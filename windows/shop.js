import {invoke} from '@tauri-apps/api/core';
import {getCurrentWindow} from '@tauri-apps/api/window';
import {listen, emitTo} from '@tauri-apps/api/event';

let ui, snapshot;
function request(type,key) {
  emitTo('pet','jimi-request',{type,key}).catch(() => ui?.report('稍后再试'));
}

// 遮阳篷和栏内空白可拖动。Tauri 的 deep 区域会跳过可点击控件。
function installControls(el) {
  const top = el.querySelector('.shop-top');
  for (const part of [el.querySelector('.shop-awning'), top]) {
    part.setAttribute('data-tauri-drag-region', 'deep');
    // 固定尺寸，双击空白处不触发系统最大化。
    part.addEventListener('mousedown', e => {
      if (e.detail === 2 && !e.target.closest('button')) e.stopPropagation();
    });
  }
  const handle = document.createElement('i');
  handle.className = 'grip';
  handle.setAttribute('aria-hidden', 'true');
  top.querySelector('.shop-nav').after(handle);

  const controls = document.createElement('div');
  controls.className = 'window-actions';
  controls.setAttribute('data-tauri-drag-region', 'false');
  for (const [cls, label, fn] of [
    ['reduce', '最小化', () => getCurrentWindow().minimize()],
    ['dismiss', '关闭', () => invoke('close_shop')],
  ]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.className = cls;
    b.onclick = fn;
    controls.append(b);
  }
  top.append(controls);
}

listen('jimi-state', async ({payload}) => {
  snapshot = payload;
  if (!ui) {
    const mouse = window.createHunt({}).pic();
    const care = {...snapshot.rules,
      remaining: () => snapshot.remaining, tripsLeft: () => snapshot.trips,
      netFish: () => request('net'),
    };
    ui = window.createShop({
      ...window.createPetArt().shopArt(mouse), care, state: () => snapshot.state,
      serve: f => request('serve', f.key), act: key => request('task', key),
    });
    installControls(ui.el);
    document.getElementById('store').append(ui.el);
    ui.open(snapshot.page || 'food');
    await invoke('shop_ready');
    return;
  }
  if (snapshot.page) ui.open(snapshot.page);
  else ui.update();
  if (snapshot.report) ui.report(snapshot.report);
}, {target:'shop'}).then(() => request('ready'));

addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => { if (e.key === 'Escape') invoke('close_shop'); });
