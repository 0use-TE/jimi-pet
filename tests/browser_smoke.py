"""用独立的 Chromium 上下文验证网页交互，不读取或修改玩家存档。"""
from pathlib import Path
import sys
import unittest

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from standalone import desktop


class Desktop(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.addClassCleanup(cls.playwright.stop)
        cls.browser = cls.playwright.chromium.launch()
        cls.addClassCleanup(cls.browser.close)

    def open_page(self, mobile=False, inline=False):
        width, height = (320, 568) if mobile else (800, 600)
        page = self.browser.new_page(viewport={'width': width, 'height': height},
                                     is_mobile=mobile, has_touch=mobile)
        self.addCleanup(page.close)
        page.set_default_timeout(5500)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('requestfailed', lambda r: errors.append(r.url[:100]))
        self.addCleanup(self.assertEqual, errors, [])
        page.clock.install(time=1700000000)
        page.clock.pause_at(1700000002)
        if inline:
            # 用带内嵌精灵图的离线版检查像素，避免 file:// 跨文件画布读取限制。
            page.route('https://jimi.test/', lambda route: route.fulfill(content_type='text/html; charset=utf-8', body=desktop()))
            page.goto('https://jimi.test/')
        else:
            page.goto((ROOT / 'index.html').as_uri())
        page.clock.run_for(32)
        return page

    def test_progress_round_trip(self):
        page = self.open_page()
        page.evaluate("""() => {
          localStorage['jimi-note'] = '便签原文';
          localStorage['jimi-spot'] = JSON.stringify({x:.62,up:90});
        }""")
        page.mouse.click(415, 195, button='right')
        page.get_by_role('menuitem', name='存档').click()
        with page.expect_download() as event:
            page.get_by_role('menuitem', name='导出存档').click()
        saved = event.value.path()
        self.assertNotIn('便签原文', saved.read_text(encoding='utf-8'))
        page.evaluate("jimi.do('pat')")
        self.assertEqual(self.wallet(page), 6)
        dialogs = []
        def accept(dialog):
            dialogs.append(dialog.type)
            dialog.accept()
        page.on('dialog', accept)
        page.mouse.click(415, 195, button='right')
        page.get_by_role('menuitem', name='存档').click()
        with page.expect_file_chooser() as chooser:
            page.get_by_role('menuitem', name='导入存档').click()
        with page.expect_navigation():
            chooser.value.set_files(saved)
        page.clock.run_for(50)
        self.assertEqual(dialogs, ['confirm'])
        self.assertEqual(self.wallet(page), 5)
        self.assertEqual(page.evaluate("localStorage['jimi-note']"), '便签原文')
        self.assertEqual(page.evaluate('jimi.state.perch'), 90)

    def test_dash_turns_on_contact(self):
        page = self.open_page()
        page.locator('#tray').click()
        page.get_by_role('menuitem', name='动作').click()
        page.get_by_role('menuitem', name='跑一跑').click()
        # 第一秒内开始的跑步也不应被延迟的问候打断。
        page.evaluate("""() => {
          window.turns = [];
          let last = jimi.state;
          function sample() {
            const s = jimi.state;
            if (last.dir !== s.dir || s.act !== 'pounce') turns.push([last.frame, s.act]);
            if (s.act === 'pounce') requestAnimationFrame(sample);
            last = s;
          }
          sample();
        }""")
        page.clock.run_for(900)
        self.assertEqual(page.evaluate('jimi.state.act'), 'pounce')
        for _ in range(16):
            page.clock.run_for(1000)
            if page.evaluate('jimi.state.act') != 'pounce':
                break
        turns = page.evaluate('turns')
        self.assertIn(len(turns), (2, 3, 4))
        self.assertEqual(turns[:-1], [[1, 'pounce']] * (len(turns) - 1))
        self.assertEqual(turns[-1], [1, 'idle'])

    def grab(self, page, dx=32, dy=-90, roll=None):
        s = page.evaluate('jimi.state')
        x = s['x'] + 125*s['scale']
        y = s['y'] + 136*s['scale']
        page.mouse.move(x, y)
        page.mouse.down()
        if roll is not None:
            page.evaluate("r => { window.originalRandom = Math.random; Math.random = () => r; }", roll)
        try:
            page.mouse.move(x+dx, y+dy)
        finally:
            if roll is not None:
                page.evaluate("Math.random = window.originalRandom; delete window.originalRandom")
        return s

    def test_pickup_cycles_and_landing(self):
        page = self.open_page()
        page.evaluate("jimi.stay = true; jimi.do('idle')")
        # 同一随机值在排除上一动作后会选出不同的结果。也覆盖从后往前选的情况。
        for roll, key in [(0, 'classic'), (0, 'paddle'), (.99, 'cuddle'), (.99, 'paddle'),
                          (0, 'classic'), (.99, 'cuddle'), (0, 'classic')]:
            with self.subTest(move=key):
                old = self.grab(page, roll=roll)
                page.clock.run_for(640)
                s = page.evaluate('jimi.state')
                self.assertEqual((s['act'], s['pickup']), ('held', key))
                self.assertAlmostEqual(s['x'], old['x']+32, delta=.1)
                # 连续七次上拖，最后一次会到屏幕顶边。
                self.assertAlmostEqual(s['y'], max(-30*s['scale'], old['y']-90), delta=.1)
                page.clock.run_for(600)
                poses = set()
                for _ in range(6):
                    page.clock.run_for(100)
                    self.assertEqual(page.evaluate('jimi.state.pickup'), key)
                    poses.add(page.evaluate('jimi.state.frame'))
                if key != 'classic':  # 原版在委屈表情处停留较久
                    self.assertGreaterEqual(len(poses), 3, 'held animation froze')
                page.mouse.up()
                self.assertEqual(page.evaluate('jimi.state.act'), 'fall')
                page.clock.run_for(80)
                self.assertTrue(page.evaluate("jimi.drawKey.startsWith('held')"))
                page.clock.run_for(210)
                s = page.evaluate('jimi.state')
                self.assertEqual((s['act'], s['pickup']), ('idle', None))
                self.assertAlmostEqual(s['floor'], s['y'])
                self.assertEqual(page.evaluate("JSON.parse(localStorage['jimi-spot'])"), page.evaluate("jimi.spot"))

    def test_quick_drop_cancel_and_nap(self):
        page = self.open_page()
        page.evaluate("jimi.stay = true; jimi.do('idle')")
        # 快速松手发生在下一次 requestAnimationFrame 之前。
        old = self.grab(page, 110, -78)
        page.mouse.up()
        page.clock.run_for(280)
        self.assertAlmostEqual(page.evaluate('jimi.state.x'), old['x']+110, delta=.1)
        self.assertEqual(page.evaluate('jimi.state.act'), 'idle')
        self.assertGreater(page.evaluate('jimi.state.perch'), 60)
        page.evaluate("jimi.do('doze')")
        page.clock.run_for(1600)
        self.grab(page)
        page.clock.run_for(580)
        nap_move = page.evaluate('jimi.state.pickup')
        self.assertIn(nap_move, ['classic', 'paddle', 'cuddle'])
        page.evaluate("""() => jimi.el.dispatchEvent(new PointerEvent('pointercancel', {pointerId:1}))""")
        page.mouse.up()
        page.clock.run_for(300)
        self.assertEqual(page.evaluate('jimi.state.act'), 'idle')
        self.assertGreater(page.evaluate('jimi.state.x'), 100)
        self.grab(page)
        page.clock.run_for(350)
        self.assertNotEqual(page.evaluate('jimi.state.pickup'), nap_move)
        page.mouse.move(795, 597)
        page.clock.run_for(350)
        page.mouse.up()
        page.clock.run_for(300)
        self.assertEqual(page.evaluate('jimi.state.perch'), 0)
        self.assertEqual(page.evaluate('jimi.state.act'), 'idle')

    def test_pickup_edges_and_inertia(self):
        page = self.open_page(inline=True)
        page.evaluate("jimi.stay = true; jimi.do('idle')")
        self.grab(page, roll=0)
        page.clock.run_for(400)
        self.assertEqual(page.evaluate('jimi.state.pickup'), 'classic')
        for x in range(360, 501, 20):
            page.mouse.move(x, 250)
            page.clock.run_for(16)
        self.assertIn('/', page.evaluate("jimi.drawKey"))
        page.clock.run_for(480)
        self.assertNotIn('/', page.evaluate("jimi.drawKey"))
        # 贴边摆动时，画布可以越界，有颜色的像素必须完整。
        for x, y in [(799, 0), (0, 0), (0, 599), (799, 599)]:
            page.mouse.move(x, y)
            page.clock.run_for(1650)
            clipped = page.evaluate("""() => {
              const c = jimi.el.querySelector('canvas'), r = c.getBoundingClientRect();
              const data = c.getContext('2d').getImageData(0,0,c.width,c.height).data;
              return data.some((alpha,i) => {
                if (i%4 !== 3 || alpha <= 86) return false;
                const x = r.left + Math.floor(i/4 % c.width)*r.width/c.width;
                const y = r.top + Math.floor(i/4/c.width)*r.height/c.height;
                return x < 0 || y < 0 || x >= innerWidth || y >= jimi.state.y + 278*jimi.state.scale;
              });
            }""")
            self.assertFalse(clipped, (x,y))
        page.mouse.up()
        page.clock.run_for(320)
        self.assertEqual(page.evaluate('jimi.state.act'), 'idle')

    def test_come_then_feed(self):
        page = self.open_page()
        page.mouse.click(660, 140, button='right')
        page.get_by_role('menuitem', name='叫基米过来').click()
        self.assertEqual(page.evaluate('jimi.state.act'), 'run')
        page.clock.run_for(5000)
        s = page.evaluate('jimi.state')
        self.assertAlmostEqual(s['x'] + 121 * s['scale'], 660)
        self.assertEqual(s['show'], 'meow')
        page.mouse.click(125, 200, button='right')
        page.get_by_role('menuitem', name='在这儿放小鱼干').click()
        page.clock.run_for(1000)
        self.assertEqual(page.evaluate('jimi.state.act'), 'pounce')
        page.clock.run_for(3200)
        s = page.evaluate('jimi.state')
        self.assertFalse(s['food'])
        self.assertEqual(s['show'], 'fish')
        self.assertAlmostEqual(s['x'] + (242 - 180) * s['scale'], 125)

    def test_small_screen(self):
        page = self.open_page(mobile=True)
        page.locator('#tray').tap()
        page.get_by_role('menuitem', name='表情').tap()
        menu = page.locator('.menu.wide')
        self.assertEqual(menu.locator('.faces button').count(), 36)
        box = menu.bounding_box()
        self.assertGreaterEqual(box['x'], 8)
        self.assertLessEqual(box['x'] + box['width'], 312)
        menu.get_by_title('看下面').tap()
        self.assertEqual(page.evaluate('jimi.state.show'), 'down')

    def open_shop(self, page):
        page.locator('#apps button[title="基米小铺"]').click()
        return page.locator('[data-app="shop"]')

    def wallet(self, page):
        return page.evaluate("JSON.parse(localStorage['jimi-care']).fish")

    def test_shop_food_and_reload(self):
        page = self.open_page()
        page.locator('#tray').click()
        page.get_by_role('menuitem', name='基米小铺').click()
        self.assertEqual(page.locator('.product').count(), 6)
        page.locator('[data-item="rice"]').click()
        self.assertEqual(self.wallet(page), 5)
        self.assertEqual(page.locator('.effects b').all_text_contents(), ['+40', '+12', '+4'])
        page.locator('.serve').dblclick()
        self.assertEqual(self.wallet(page), 2)
        self.assertTrue(page.evaluate('jimi.state.food'))
        page.reload()
        page.clock.run_for(32)
        self.assertEqual(self.wallet(page), 5)
        shop = self.open_shop(page)
        shop.locator('[data-item="can"]').click()
        shop.locator('.serve').click()
        self.assertEqual(self.wallet(page), 0)
        page.clock.run_for(5000)
        self.assertFalse(page.evaluate('jimi.state.food'))
        self.assertGreater(page.evaluate("JSON.parse(localStorage['jimi-care']).full"), 99)
        page.reload()
        page.clock.run_for(32)
        self.assertEqual(self.wallet(page), 0)
        shop = self.open_shop(page)
        self.assertTrue(shop.locator('.serve').is_disabled())
        shop.locator('[data-item="strip"]').click()
        self.assertIn('差 3 条', shop.locator('.serve').inner_text())
        shop.locator('.serve').click()
        self.assertTrue(shop.locator('.pond').is_visible())

    def test_feed_during_ball_chase(self):
        page = self.open_page()
        shop = self.open_shop(page)
        page.evaluate("""() => {
          jimiHome.show('ball', .92);
          jimiHome.use('ball', true);
        }""")
        self.assertTrue(page.evaluate('jimiHome.chasing'))
        shop.locator('[data-item="rice"]').click()
        shop.locator('.serve').click()
        page.clock.run_for(64)
        self.assertFalse(page.evaluate('jimiHome.chasing'))
        page.clock.run_for(5000)
        state = page.evaluate("JSON.parse(localStorage['jimi-care'])")
        self.assertEqual((state['fish'], state['order'], state['bond']), (2, 0, 4))
        self.assertGreater(state['full'], 99)

    def test_pond_and_daily_limits(self):
        page = self.open_page()
        shop = self.open_shop(page)
        shop.get_by_text('赚鱼', exact=True).click()
        net = shop.locator('.net')
        status = shop.locator('.shop-status')
        self.assertEqual(status.inner_text(), '')
        net.click()  # 第一帧在最左边，捞空不会消耗次数
        self.assertEqual(status.inner_text(), '等鱼进框')
        self.assertEqual(self.wallet(page), 5)
        page.clock.run_for(1050)
        net.dblclick()
        self.assertEqual(self.wallet(page), 7)
        self.assertEqual(status.inner_text(), '+2 条')
        for total in (9, 11):
            page.clock.fast_forward(2100)
            self.assertEqual(status.inner_text(), '')
            net.click()
            self.assertEqual(self.wallet(page), total)
        self.assertTrue(net.is_disabled())
        self.assertEqual(net.inner_text(), '已捞完')
        page.reload()
        page.clock.run_for(32)
        shop = self.open_shop(page)
        shop.get_by_text('赚鱼', exact=True).click()
        self.assertTrue(shop.locator('.net').is_disabled())
        self.assertEqual(self.wallet(page), 11)
        page.clock.fast_forward(24*3600*1000)
        self.assertFalse(shop.locator('.net').is_disabled())

    def test_pat_and_butterfly_rewards(self):
        page = self.open_page()
        shop = self.open_shop(page)
        shop.get_by_text('赚鱼', exact=True).click()
        shop.locator('[data-job="pat"]').dblclick()
        self.assertEqual(self.wallet(page), 6)
        shop.locator('[data-job="tease"]').click()
        self.assertFalse(shop.is_visible())
        self.assertTrue(page.evaluate('jimi.state.play'))
        page.clock.run_for(19500)
        self.assertEqual(self.wallet(page), 6)
        page.clock.run_for(700)
        self.assertFalse(page.evaluate('jimi.state.play'))
        self.assertEqual(self.wallet(page), 8)

    def test_shop_game_and_first_mouse(self):
        page = self.open_page()
        page.locator('#tray').click()
        page.get_by_role('menuitem', name='游戏').click()
        page.get_by_role('menuitem', name='池塘捞鱼').click()
        self.assertTrue(page.locator('.pond').is_visible())
        page.locator('[data-job="hunt"]').click()
        self.assertFalse(page.locator('.pond').is_visible())
        page.clock.run_for(820)
        page.locator('.mouse').first.click()
        page.clock.run_for(3500)
        self.assertIn('抓到 1 只', page.locator('.huntbar').inner_text())
        page.keyboard.press('Escape')
        self.assertEqual(self.wallet(page), 6)
        shop = self.open_shop(page)
        self.assertEqual(shop.locator('[data-job="hunt"] small').inner_text(), '剩5条')

    def test_compact_shop_rows(self):
        page = self.open_page(mobile=True)
        shop = self.open_shop(page)
        shop.get_by_text('赚鱼', exact=True).tap()
        self.assertEqual(shop.locator('.jobs button').count(), 6)
        self.assertTrue(shop.locator('.shop-pages').evaluate(
            'e => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight'))
        self.assertTrue(shop.locator('.job').evaluate_all(
            'rows => rows.every(row => row.scrollWidth <= row.clientWidth && row.clientHeight >= 38)'))
        self.assertTrue(shop.locator('[data-job="fur"]').is_disabled())
        shop.locator('[data-job="pat"] b').tap()
        self.assertEqual(self.wallet(page), 6)
        self.assertEqual(shop.locator('[data-job="pat"] small').inner_text(), '再摸4次')
        self.assertEqual(shop.locator('[data-job="pat"] strong').inner_text(), '+1团')
        shop.get_by_text('食物', exact=True).tap()
        self.assertEqual(shop.locator('.shop-status').inner_text(), '')

    def test_shop_disabled_and_completed_rows(self):
        page = self.open_page()
        page.evaluate("""() => {
          const s = JSON.parse(localStorage['jimi-care']);
          s.fur = 2; s.full = 12; s.bonus.tease = 2;
          localStorage['jimi-care'] = JSON.stringify(s);
        }""")
        page.reload()
        page.clock.run_for(32)
        shop = self.open_shop(page)
        shop.get_by_text('赚鱼', exact=True).click()
        self.assertTrue(shop.locator('[data-job="trip"]').is_disabled())
        self.assertEqual(shop.locator('[data-job="trip"] small').inner_text(), '先喂食')
        self.assertTrue(shop.locator('[data-job="tease"]').is_disabled())
        self.assertEqual(shop.locator('[data-job="tease"] strong').inner_text(), '✓')
        fur = shop.locator('[data-job="fur"]')
        fur.press('Enter')
        self.assertTrue(fur.is_disabled())
        self.assertEqual(self.wallet(page), 6)
        self.assertEqual(fur.locator('small').inner_text(), '缺2团')

    def test_shop_small_screen(self):
        page = self.open_page(mobile=True)
        page.locator('#icons').get_by_text('基米小铺').tap()
        page.locator('[data-item="rice"]').tap()
        box = page.locator('.serve').bounding_box()
        self.assertLessEqual(box['y'] + box['height'], 520)
        self.assertFalse(page.evaluate("""Array.from(document.querySelectorAll('.shop, .shop-pages, #bar'))
                                           .some(node => node.scrollWidth > node.clientWidth)"""))
        page.locator('.serve').tap()
        self.assertEqual(self.wallet(page), 2)
        self.assertFalse(page.locator('[data-app="shop"]').is_visible())
        self.assertTrue(page.evaluate('jimi.state.food'))

    def test_focus_resumes_and_pays_once(self):
        page = self.open_page()
        page.locator('#tray').click()
        page.get_by_role('menuitem', name='动作').click()
        page.get_by_role('menuitem', name='陪我专注').click()
        deadline = page.evaluate("+localStorage['jimi-focus']")
        self.assertEqual(deadline - page.evaluate('Date.now()'), 25 * 60_000)
        page.clock.fast_forward(60_000)
        page.reload()
        page.clock.run_for(32)
        self.assertEqual(page.evaluate('jimi.state.act'), 'doze')
        self.assertEqual(page.evaluate("+localStorage['jimi-focus']"), deadline)

        page.clock.fast_forward(24 * 60_000)
        page.clock.run_for(1800)
        self.assertNotEqual(page.evaluate('jimi.state.act'), 'doze')
        self.assertFalse(page.evaluate("localStorage['jimi-focus']"))
        reward = """() => { const s = JSON.parse(localStorage['jimi-care']);
                            return [s.focused, s.fish]; }"""
        self.assertEqual(page.evaluate(reward), [1, 7])
        page.reload()
        page.clock.fast_forward(2000)
        self.assertEqual(page.evaluate(reward), [1, 7])

    def test_focus_returns_to_bed_unless_cancelled(self):
        page = self.open_page()
        page.evaluate("""() => {
          const s = JSON.parse(localStorage['jimi-care']);
          s.own.bed = 1;
          localStorage['jimi-care'] = JSON.stringify(s);
          localStorage['jimi-home'] = JSON.stringify({on: {bed: true}, at: {bed: .43}});
          localStorage['jimi-focus'] = Date.now() + 60_000;
        }""")
        page.reload()
        page.clock.run_for(1400)
        self.assertEqual(page.evaluate('[jimi.state.act, jimiHome.inside]'), ['doze', 'bed'])
        page.reload()
        page.clock.run_for(32)
        self.assertEqual(page.evaluate('jimi.state.act'), 'run')
        # 排除普通的随机散步，等完整一轮待机后确认不会继续往窝里跑。
        x = page.evaluate('jimi.state.x')
        page.locator('#tray').click()
        page.get_by_role('menuitem', name='动作').click()
        page.get_by_role('menuitemcheckbox', name='待着别动').click()
        page.locator('#tray').click()
        page.get_by_role('menuitem', name='动作').click()
        page.get_by_role('menuitem', name='结束专注').click()
        page.clock.run_for(4800)
        self.assertEqual(page.evaluate('jimi.state.x'), x)
        self.assertNotEqual(page.evaluate('jimi.state.act'), 'doze')
        self.assertFalse(page.evaluate("localStorage['jimi-focus']"))
        self.assertEqual(page.evaluate("JSON.parse(localStorage['jimi-care']).focused"), 0)


if __name__ == '__main__':
    unittest.main(verbosity=2)
