import {invoke} from '@tauri-apps/api/core';
import {listen, emitTo} from '@tauri-apps/api/event';
import {hitTest} from './hit.js';

let shop = false, page = 'food', transferring = false;
const send = (name, data) => emitTo('shop', name, data);
const receive = (name, fn) => listen(name, e => fn(e.payload), {target:'pet'});
const native = {
  async openShop(view) {
    page = view;
    try {
      if (shop) await send('jimi-state', {...app.snapshot(), page});
      await invoke('open_shop');
    } catch { app.jimi.say('小铺打开失败'); }
  },
  hideShop() { shop = false; return invoke('close_shop'); },
  sync() { if (shop) send('jimi-state', app.snapshot()); },
};
const app = window.startJimiDesktop({
  floating:true, native, position:.77,
  extraMenu: () => ['-', {name:'收起到托盘', run:() => invoke('hide_pet')}],
});

async function transfer(action) {
  if (transferring) return;
  transferring = true;
  try {
    if (action === 'export') {
      if (await invoke('export_save', {data:window.JimiSave.dump()})) app.jimi.say('已导出');
      return;
    }
    const file = await invoke('read_save');
    if (!file) return;
    const data = window.JimiSave.parse(file);
    if (!await invoke('confirm_import', {fish:data.care.fish})) return;
    if (shop) await native.hideShop();
    window.JimiSave.restore(data);
    location.reload();
  } catch { await invoke('transfer_error', {saving:action === 'export'}); }
  finally { transferring = false; }
}

function command(action) {
  app.closeMenu();
  if (action === 'menu') app.petMenu();
  if (action === 'shop') app.openShop();
  if (action === 'recall') app.away ? app.recall() : app.jimi.do('come', innerWidth / 2);
  if (action === 'import' || action === 'export') transfer(action);
}

async function boot() {
  await Promise.all([
    receive('jimi-command', command),
    receive('jimi-cursor', ([x,y]) => {
      // 只在本窗口内更新逗猫棒和视线，不产生系统鼠标输入。
      window.dispatchEvent(new PointerEvent('pointermove', {
        clientX:x/devicePixelRatio, clientY:y/devicePixelRatio,
      }));
    }),
    receive('jimi-request', ({type,key}) => {
      if (type === 'ready') {
        shop = true;
        return send('jimi-state', {...app.snapshot(), page});
      }
      if (!shop) return;
      const report = app.request(type,key);
      if (shop) send('jimi-state', {...app.snapshot(), report});
    }),
    receive('jimi-closed', () => { shop = false; }),
  ]);
  addEventListener('contextmenu', e => e.preventDefault());
  hitTest(app, payload => invoke('update_regions', payload));
  await invoke('pet_ready');
}

boot().catch(e => { console.error(e); invoke('startup_error'); });
