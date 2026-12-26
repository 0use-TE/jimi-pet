import {invoke} from '@tauri-apps/api/core';
import {listen, emitTo} from '@tauri-apps/api/event';

let ui, snapshot;
function request(type,key) {
  emitTo('pet','jimi-request',{type,key}).catch(() => ui?.report('稍后再试'));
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
