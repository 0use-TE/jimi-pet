// 编译进测试版的 WebView2 自检。只操作三个隐藏窗口内的 DOM。
(async () => {
  const invoke = window.__TAURI_INTERNALS__.invoke;
  const label = window.__TAURI_INTERNALS__.metadata.currentWindow.label;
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
    if (label === 'tray') {
      const button = action => q('[data-action="' + action + '"]');
      const checked = action => button(action).getAttribute('aria-checked') === 'true';
      await until(() => !q('#context').hidden && q('#context .balance').textContent === '5', 'tray balance');
      await until(() => Math.abs(innerHeight - q('#context').offsetHeight) <= 1, 'tray size');
      assert(q('#context').scrollWidth <= innerWidth + 1, 'tray clipped');
      assert(button('toggle').textContent === '隐藏基米', 'tray visibility');
      assert(!checked('pass'), 'unexpected passthrough');
      button('pass').click();
      await until(() => checked('pass'), 'enable passthrough');
      button('toggle').click();
      await until(() => button('toggle').textContent === '显示基米', 'tray while hidden');
      assert(checked('pass'), 'passthrough lost when hidden');
      button('pass').click();
      await until(() => !checked('pass'), 'restore passthrough');
      button('toggle').click();
      await until(() => button('toggle').textContent === '隐藏基米', 'tray after showing');
      await report({stage:'tray',size:[innerWidth,innerHeight],icons:q('#context').querySelectorAll('canvas').length});
      button('shop').click();
      await until(() => !q('#prompt').hidden, 'no import prompt', 20000);
      await until(() => Math.abs(innerWidth - 304) <= 1, 'confirm width');
      assert(q('#prompt .balance').textContent === '12', 'import amount');
      assert(q('#prompt').scrollHeight <= innerHeight + 1, 'confirm clipped');
      await report({stage:'confirm',size:[innerWidth,innerHeight]});
      document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape'}));
      await until(() => q('#prompt .balance').textContent === '45', 'second import amount');
      button('accept').click();
      await until(() => q('#subject').textContent === '导入失败', 'no notice');
      assert(button('cancel').hidden && q('#prompt .balance').hidden, 'notice content');
      button('accept').click();
      await report({stage:'notice'});
      return;
    }
    if (label === 'shop') {
      await until(() => q('.wallet b')?.textContent, 'shop failed to receive state');
      const fish = () => +q('.wallet b').textContent;
      const count = sel => document.querySelectorAll(sel).length;
      assert(q('.shop-top .window-actions .dismiss')?.title === '关闭', 'missing close');
      assert(q('.shop-top .window-actions .reduce')?.title === '最小化', 'missing minimize');
      assert(q('.shop-awning').getAttribute('data-tauri-drag-region') === 'deep', 'missing drag area');
      assert(getComputedStyle(q('#store')).borderTopWidth === '0px', 'unexpected frame');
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
      // 在隔离配置内走真实的拎起、循环、收腿和落地。合成指针没有系统捕获对象。
      jimi.stay = true;
      const seen = [];
      const pointer = (type, x, y) => c.dispatchEvent(new PointerEvent(type, {
        bubbles:true, pointerId:71, pointerType:'mouse', clientX:x, clientY:y,
        buttons:type === 'pointerup' ? 0 : 1,
      }));
      const moves = JIMI_SPRITES.anims.held.actions;
      for (let i = 0; i < 5; i++) {
        const s = jimi.state, x = s.x + 125*s.scale, y = s.y + 125*s.scale;
        c.setPointerCapture = () => {};
        try { pointer('pointerdown', x, y); } finally { delete c.setPointerCapture; }
        pointer('pointermove', x, y - 100*s.scale);
        const move = moves.find(a => a.key === jimi.state.pickup);
        assert(move && move.key !== seen.at(-1), 'invalid or repeated pickup');
        await until(() => jimi.state.act === 'held' && jimi.state.frame >= move.first + 1, 'no pickup ' + move.key);
        assert(jimi.state.pickup === move.key && jimi.drawKey.startsWith('held'), 'wrong pickup');
        assert(c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i) => i%4 === 3 && v > 200), 'empty pickup');
        seen.push(jimi.state.pickup);
        pointer('pointerup', x, y - 100*s.scale);
        await until(() => jimi.state.act === 'idle', 'failed to land');
        assert(jimi.state.y === jimi.state.floor, 'floating after drop');
      }
      await report({stage:'pickup',moves:seen});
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
    // 首次从真实托盘菜单打开，第二次从猫身上的菜单打开。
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
    assert(!await invoke('confirm_import', {fish:12}), 'Escape accepted import');
    assert(await invoke('confirm_import', {fish:45}), 'import confirmation ignored');
    await invoke('transfer_error', {saving:false});
    await pause(300);
    await invoke('hide_pet');
    await invoke('pet_ready');
    sessionStorage.setItem('reloading', '1');
    location.reload();
  } catch (e) { await report({failed:true, reason:String(e), trace:e.stack}); }
})();
