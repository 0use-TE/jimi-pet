"""两个独立站点测试挂件。JIMI_SCRIPT_URL 可指向已部署的 jimi.js。"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import html
import os
from pathlib import Path
import tempfile
from threading import Thread
import unittest
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PET = 'window.JimiPet.instance'
HOST = '[data-jimi-pet]'
CAT = HOST + ' [aria-label^="基米，"]'


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        super().end_headers()


class Widget(unittest.TestCase):
    @classmethod
    def serve(cls, path):
        http = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(path)))
        Thread(target=http.serve_forever, daemon=True).start()
        cls.addClassCleanup(http.server_close)
        cls.addClassCleanup(http.shutdown)
        return 'http://127.0.0.1:%s/' % http.server_port

    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        cls.folder = Path(temp.name)
        cls.url = cls.serve(cls.folder)
        cls.src = os.getenv('JIMI_SCRIPT_URL') or cls.serve(ROOT / 'release/web') + 'jimi.js'
        pw = sync_playwright().start()
        cls.addClassCleanup(pw.stop)
        cls.browser = pw.chromium.launch()
        cls.addClassCleanup(cls.browser.close)

    def load(self, attributes='', mobile=False, classic=True):
        page = self.browser.new_page(viewport={'width': 360 if mobile else 960, 'height': 690},
                                     is_mobile=mobile, has_touch=mobile)
        page.set_default_timeout(9000)
        self.addCleanup(page.close)
        errors, requests = [], []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('requestfailed', lambda r: errors.append((r.url[:100], r.failure)))
        page.on('request', lambda r: requests.append(r.url) if r.url.startswith('http') else None)
        self.addCleanup(self.assertEqual, errors, [])
        page.clock.install(time=1800000000)
        page.clock.pause_at(1800000002)
        tag = '<script defer src="%s" %s></script>' % (html.escape(self.src), attributes)
        doc = """<!doctype html><html lang="zh"><head><meta charset="utf-8">
          <meta name="viewport" content="width=device-width,initial-scale=1">
          <style>body{min-height:180vh}button{color:red!important} canvas,.menu,.win{display:none!important}</style>
          %s</head><body><input id="field"><button id="user">站点按钮</button>
          <script>
          window.unrelated = 0;
          document.getElementById('user').onclick = () => unrelated++;
          document.getElementById('user').oncontextmenu = e => { e.preventDefault(); unrelated += 10; };
          localStorage.setItem('jimi-care','站点自己的值');
          localStorage.setItem('jimi-note','私有文字');
          </script></body></html>""" % (tag if classic else '')
        (self.folder / 'index.html').write_text(doc, encoding='utf-8')
        page.goto(self.url)
        page.clock.run_for(48)
        if classic:
            self.assertTrue(page.evaluate('!!window.JimiPet'))
            self.assertEqual(requests, [self.url, self.src])
        self.requests = requests
        return page

    def test_integration_page(self):
        page = self.browser.new_page(viewport={'width':360, 'height':660}, is_mobile=True, has_touch=True)
        self.addCleanup(page.close)
        # 不写系统剪贴板，只核对页面想复制的内容。
        page.add_init_script("""Object.defineProperty(navigator,'clipboard',{
          value:{writeText:async text=>{window.copied=text}}})""")
        page.goto(urljoin(self.src, './'))
        page.locator('#copy').tap()
        self.assertEqual(page.evaluate('window.copied'), '<script defer src="' + self.src + '"></script>')
        page.locator('#npm').tap()
        page.locator('#copy').tap()
        url = page.locator('#package').get_attribute('href')
        self.assertEqual(page.locator('#download').get_attribute('href'),
                         url.replace('jimi-pet-web-', 'jimi-web-').replace('.tgz', '.zip'))
        self.assertRegex(url, r'/jimi-pet-web-\d+\.\d+\.\d+\.tgz$')
        self.assertEqual(page.evaluate('window.copied'), 'npm install ' + url)
        page.locator('#example .copy').tap()
        self.assertIn('const jimi = mount()', page.evaluate('window.copied'))
        self.assertEqual(page.evaluate('document.documentElement.scrollWidth'), 360)
        page.locator('#html').tap()
        self.assertFalse(page.locator('#example').is_visible())

    def test_script_shop_game_and_host_isolation(self):
        page = self.load('data-size=".5" data-bottom="38" data-position=".65" data-z-index="711"')
        state = page.evaluate(PET + '.state')
        self.assertAlmostEqual(state['x'] / state['maxX'], .65)
        self.assertEqual(state['scale'], .5)
        self.assertAlmostEqual(state['floor'] + 224*state['scale'], 690-38)
        self.assertEqual(page.locator(HOST).evaluate('(e)=>getComputedStyle(e).zIndex'), '711')
        self.assertTrue(page.evaluate("!window.createJimi && !window.jimi && !window.JIMI_FOODS"))
        page.locator('#field').fill('hello')
        page.locator('#user').click()
        page.locator('#user').click(button='right')
        self.assertEqual(page.evaluate('unrelated'), 11)
        page.locator(CAT).click(button='right')
        page.get_by_role('menuitem', name='基米小铺').click()
        self.assertEqual(page.locator('.product').count(), 6)
        page.locator('[data-page=earn]').click()
        page.locator('[data-job=pat]').click()
        self.assertEqual(page.locator('.wallet b').inner_text(), '6')
        page.clock.run_for(940)
        page.locator('.net').click()
        self.assertEqual(page.locator('.wallet b').inner_text(), '8')
        page.locator('[data-page=food]').click()
        page.locator('[data-item=cube]').click()
        page.locator('.serve').click()
        page.clock.run_for(5000)
        self.assertEqual(page.evaluate(PET + '.state.fish'), 6)
        self.assertEqual(page.evaluate("localStorage['jimi-care']"), '站点自己的值')
        self.assertEqual(page.evaluate("localStorage['jimi-note']"), '私有文字')
        self.assertEqual(page.locator('#field').input_value(), 'hello')
        page.locator('button.close').click()
        page.evaluate(PET + ".act('run')")
        self.assertEqual(page.evaluate(PET + '.state.act'), 'pounce')
        self.assertEqual(len(self.requests), 2, '挂件运行时又加载了外部资源')
        page.reload()
        page.clock.run_for(48)
        self.assertEqual(page.evaluate(PET + '.state.fish'), 6)
        page.locator(CAT).click(button='right')
        page.locator('#user').click()
        self.assertEqual(page.locator('.menu').count(), 0)

    def test_collapse_drag_and_teardown(self):
        page = self.load('data-storage="false"')
        pos = page.locator(CAT).bounding_box()
        page.mouse.move(pos['x']+70, pos['y']+72)
        page.mouse.down()
        page.mouse.move(330,360,steps=8)
        page.clock.run_for(300)
        self.assertEqual(page.evaluate(PET+'.state.act'), 'held')
        page.mouse.up()
        page.clock.run_for(500)
        self.assertGreater(page.evaluate(PET+'.state.perch'), 100)
        page.locator(CAT).click(button='right')
        page.get_by_role('menuitem',name='收起基米').click()
        self.assertFalse(page.evaluate(PET+'.visible'))
        page.locator('#launcher').click()
        self.assertTrue(page.evaluate(PET+'.visible'))
        page.evaluate(PET+'.hide()')
        self.assertFalse(page.locator('#launcher').is_visible())
        page.evaluate(PET+'.show()')
        page.evaluate(PET+".say('<i>喵</i>')")
        self.assertEqual(page.evaluate(PET+'.state.says'), '<i>喵</i>')
        page.evaluate(PET+'.destroy()')
        self.assertEqual(page.locator(HOST).count(), 0)
        self.assertFalse(page.evaluate('!!JimiPet.instance'))
        page.evaluate('JimiPet.mount({storage:false}); JimiPet.mount()')
        page.clock.run_for(50)
        self.assertEqual(page.locator(CAT).count(), 1)
        page.evaluate('JimiPet.destroy(); JimiPet.destroy()')
        page.clock.run_for(5000)
        self.assertEqual(page.locator(HOST).count(), 0)
        self.assertEqual(page.evaluate('Object.keys(localStorage).sort()'), ['jimi-care','jimi-note'])

    def test_mobile_long_press(self):
        page = self.load(mobile=True)
        # 由浏览器分发触屏长按，验证菜单与小屏收网控件。
        touch = page.context.new_cdp_session(page)
        b = page.locator(CAT).bounding_box()
        touch.send('Input.dispatchTouchEvent', {'type':'touchStart', 'touchPoints':[
            {'x':round(b['x']+68), 'y':round(b['y']+63)}]})
        page.clock.run_for(560)
        touch.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
        page.get_by_role('menuitem',name='基米小铺').tap()
        page.locator('[data-page=earn]').tap()
        for css in ['.net', '[data-job=focus]', '.close']:
            r = page.locator(css).bounding_box()
            self.assertTrue(0 <= r['x'] and r['x']+r['width'] <= 360)
            self.assertLessEqual(r['y']+r['height'],690)
        page.locator('[data-job=hunt]').tap()
        self.assertTrue(page.locator('.huntbar').is_visible())
        page.clock.run_for(1250)
        self.assertGreater(page.locator('.mouse').count(), 0)
        page.locator('.huntbar button').tap()
        self.assertFalse(page.locator('.huntbar').is_visible())

    def test_trip_has_a_way_back(self):
        page = self.load()
        page.evaluate(PET + ".openShop('earn')")
        page.locator('[data-job=trip]').click()
        page.clock.run_for(3500)
        self.assertEqual(page.evaluate(PET+'.state.gone'), 'away')
        page.reload()
        page.clock.run_for(48)
        page.locator('#launcher').click()
        # 从左侧屏幕外跑到 40% 处是该尺寸下最远的返程，可能超过五秒。
        page.get_by_role('menuitem',name='叫它回来').evaluate("""button => {
          const random = Math.random;
          try { Math.random = () => .999999; button.click(); }
          finally { Math.random = random; }
        }""")
        self.assertLess(page.evaluate(PET+'.state.x'), 0)
        for _ in range(32):
            page.clock.run_for(250)
            state = page.evaluate(PET+'.state')
            if not state['gone']:
                break
        self.assertIsNone(state['gone'])
        self.assertAlmostEqual(state['x'] / state['maxX'], .4, delta=.01)
        self.assertFalse(page.locator('#launcher').is_visible())

    def test_manual_and_repeat(self):
        page = self.load('data-auto="false"')
        self.assertEqual(page.locator(HOST).count(), 0)
        page.evaluate('JimiPet.mount({storageKey:"news"})')
        page.add_script_tag(url=self.src)
        page.clock.run_for(50)
        self.assertEqual(page.locator(HOST).count(), 1)
        self.assertTrue(page.evaluate("!!localStorage['jimi-pet:news:jimi-care']"))

    def test_module(self):
        page = self.load(classic=False)
        page.evaluate("""async url => {
          const {mount} = await import(url);
          window.firstPet = mount({storageKey:'a',position:.12});
          window.otherPet = mount({storageKey:'b',position:.85});
        }""", urljoin(self.src, 'jimi.esm.js'))
        page.clock.run_for(50)
        self.assertFalse(page.evaluate('!!window.JimiPet'))
        self.assertEqual(page.locator(CAT).count(),2)
        page.evaluate("firstPet.act('pat')")
        self.assertEqual(page.evaluate('[firstPet.state.fish,otherPet.state.fish]'),[6,5])
        page.evaluate('firstPet.destroy(); otherPet.destroy()')
        self.assertEqual(page.locator(HOST).count(),0)


if __name__ == '__main__':
    unittest.main(verbosity=2)
