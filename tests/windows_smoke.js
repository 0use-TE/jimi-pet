// 编译进测试版的 WebView2 自检。只操作两个隐藏窗口内的 DOM。
(async () => {
  const invoke = window.__TAURI_INTERNALS__.invoke;
  const label = location.pathname.endsWith('shop.html') ? 'shop' : 'pet';
  const report = payload => invoke('plugin:event|emit_to', {
    target: {kind: 'Any'}, event: 'smoke-report', payload: {label, ...payload},
  });
  const q = s => document.querySelector(s);
  const assert = (v, msg) => { if (!v) throw new Error(msg); };
  const pause = ms => new Promise(r => setTimeout(r, ms));
  async function until(test, msg, timeout = 7000) {
    const start = Date.now();
    while (!test()) {
      if (Date.now() - start > timeout) throw new Error(msg);
      await pause(60);
    }
  }
  addEventListener('error', e => report({failed:true, reason:e.message}));
  addEventListener('unhandledrejection', e => report({failed:true, reason:String(e.reason)}));
  try {
    await report({stage:'ready', size:[innerWidth, innerHeight], dpr:devicePixelRatio,
      visibility:document.visibilityState, scripts:document.scripts.length});
    if (label === 'shop') {
      await until(() => q('.wallet b')?.textContent, 'shop failed to receive state');
      const fish = () => +q('.wallet b').textContent;
      const count = sel => document.querySelectorAll(sel).length;
      assert(count('.product') === 6 && count('.job') === 6, 'shop content');
      assert(q('.shop-pages').scrollHeight <= q('.shop-pages').clientHeight + 1, 'food clipped');
      await report({stage:'snapshot', fish:fish(), state:q('.shop-status').textContent});
      if (fish() === 4) {
        await report({stage:'reopened'});
        q('[data-page=earn]').click();
        q('[data-job=hunt]').click();
        return;
      }
      assert(fish() === 5, 'unexpected initial balance');
      q('[data-page=earn]').click();
      assert(q('.shop-pages').scrollHeight <= q('.shop-pages').clientHeight + 1, 'earn clipped');
      q('[data-job=pat]').click();
      await until(() => fish() === 6, 'pat reward');
      await report({stage:'reward', fish:fish()});
      q('[data-page=food]').click();
      q('[data-item=cube]').click();
      q('.serve').click();
      return;
    }
    const state = () => JSON.parse(localStorage.getItem('jimi-care'));
    assert(getComputedStyle(document.body).backgroundColor === 'rgba(0, 0, 0, 0)', 'opaque body');
    await until(() => window.jimi && jimi.drawKey, 'pet not drawn');
    const c = jimi.el.querySelector('canvas');
    const rgba = c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    const pixels = rgba.filter((a,i) => i%4 === 3 && a > 127).length;
    assert(pixels > 1000, 'missing sprite');
    if (sessionStorage.getItem('reloading')) {
      assert(state().fish === 4 && !state().order, 'reloaded balance');
      await report({stage:'persisted',fish:state().fish});
      await report({done:true,stage:'finished'});
      return;
    }
    assert(state().fish === 5, 'dirty profile');
    const open = () => {
      jimi.el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
      const shop = [...document.querySelectorAll('.menu button')].find(b => b.textContent.includes('基米小铺'));
      assert(shop, 'context menu');
      shop.click();
    };
    await report({stage:'drawn', pixels, origin:location.origin});
    await until(() => window.nativeHitOK, 'passthrough');
    open();
    await until(() => state().fish === 4 && !state().order, 'feed not settled', 14000);
    assert(state().full > 73, 'meal gain');
    const dump = window.JimiSave.parse(window.JimiSave.dump());
    assert(dump.care.fish === 4, 'save balance');
    await report({stage:'fed',fish:state().fish,full:state().full});
    await pause(300);
    open();
    await until(() => q('.huntbar') && q('.mouse'), 'shop to hunt');
    q('.huntbar button').click();
    assert(!q('.huntbar'), 'hunt did not stop');
    await report({stage:'hunt'});
    await invoke('hide_pet');
    await invoke('pet_ready');
    sessionStorage.setItem('reloading', '1');
    location.reload();
  } catch (e) { await report({failed:true, reason:String(e), trace:e.stack}); }
})();
