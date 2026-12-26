import { start } from 'jimi:runtime';
import css from 'jimi:style';

const bounded = (v, min, max, fallback) =>
  v !== '' && Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Number(v))) : fallback;

// 每个实例独立维护全局监听器、帧、定时器和存档。销毁后页面不再持有基米。
function scope(stage, root, prefix) {
  const events = new AbortController(), frames = new Map(), timers = new Set(), intervals = new Set();
  const target = type => ['keydown', 'pointerdown', 'contextmenu'].includes(type) ? root : window;
  const store = {
    getItem(key) { try { return prefix && localStorage.getItem(prefix + key); } catch { return null; } },
    setItem(key, value) { try { if (prefix) localStorage.setItem(prefix + key, value); } catch {} },
  };
  let disposed = false, paused = false, sequence = 0;
  function schedule(id, entry) {
    entry.raf = requestAnimationFrame(t => {
      frames.delete(id);
      if (!disposed) entry.fn(t);
    });
  }
  return {
    document: {
      body: stage, documentElement: document.documentElement,
      createElement: tag => document.createElement(tag),
      getElementById: id => root.getElementById(id),
      get activeElement() { return root.activeElement; },
    },
    localStorage: store, signal: events.signal,
    addEventListener(type, fn, capture) {
      target(type).addEventListener(type, fn, {capture: !!capture, signal: events.signal});
    },
    removeEventListener(type, fn, capture) { target(type).removeEventListener(type, fn, capture); },
    requestAnimationFrame(fn) {
      if (disposed) return 0;
      const id = ++sequence, entry = {fn, raf:0};
      frames.set(id, entry);
      if (!paused) schedule(id, entry);
      return id;
    },
    cancelAnimationFrame(id) {
      const entry = frames.get(id);
      if (entry) cancelAnimationFrame(entry.raf);
      frames.delete(id);
    },
    pause() {
      paused = true;
      frames.forEach(entry => cancelAnimationFrame(entry.raf));
    },
    resume() {
      paused = false;
      frames.forEach((entry,id) => schedule(id,entry));
    },
    setTimeout(fn, ms) {
      if (disposed) return 0;
      const id = setTimeout(() => { timers.delete(id); if (!disposed) fn(); }, ms);
      timers.add(id);
      return id;
    },
    clearTimeout(id) { timers.delete(id); clearTimeout(id); },
    setInterval(fn, ms) {
      if (disposed) return 0;
      const id = setInterval(fn, ms); intervals.add(id); return id;
    },
    dispose() {
      disposed = true;
      events.abort();
      frames.forEach(entry => cancelAnimationFrame(entry.raf));
      timers.forEach(id => clearTimeout(id));
      intervals.forEach(id => clearInterval(id));
      frames.clear(); timers.clear(); intervals.clear();
    },
  };
}

export function mount(options = {}) {
  if (typeof document === 'undefined' || !document.body)
    throw new Error('请在页面加载后调用 mount()');
  const host = document.createElement('div');
  host.setAttribute('data-jimi-pet', '');
  host.lang = 'zh-CN';
  const root = host.attachShadow({mode:'open'});
  const stage = document.createElement('div'), wins = document.createElement('div');
  stage.id = 'stage'; wins.id = 'wins';
  stage.append(wins);
  const bottom = bounded(options.bottom, 0, Math.max(0, innerHeight - 180), 0);
  const z = Math.round(bounded(options.zIndex, 0, 2147483647, 9999));
  host.style.cssText = 'all:initial;position:fixed;inset:0;display:block;pointer-events:none;isolation:isolate;z-index:' + z;
  const style = document.createElement('style');
  if (options.nonce) style.nonce = options.nonce;
  style.textContent = css;
  const launcher = document.createElement('button');
  launcher.id = 'launcher'; launcher.hidden = true; launcher.title = '显示基米';
  launcher.type = 'button';
  launcher.setAttribute('aria-label', '显示基米');
  launcher.style.bottom = (bottom + 8) + 'px';
  launcher.onclick = () => stage.hidden ? show() : app.petMenu();
  root.append(style, stage, launcher);
  stage.style.setProperty('--bar', bottom + 'px');
  const ns = options.storage === false ? null : 'jimi-pet:' + (options.storageKey || 'default') + ':';
  const runtime = scope(stage, root, ns);
  document.body.append(host);
  let app, destroyed = false, hadSound = false;
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    runtime.dispose();
    if (app) app.sound.on = false;
    app = null;
    host.remove();
    stage.replaceChildren();
    launcher.onclick = null;
    options.onDestroy?.();
  }
  try {
    app = start(runtime, {
      floating: true, size: bounded(options.size, .25, 1.5, .6), bottom,
      position: bounded(options.position, 0, 1, .78),
      sound: typeof options.sound === 'boolean' ? options.sound : undefined,
      onTrip(out, icon) {
        if (!stage.hidden) launcher.hidden = !out;
        if (out) launcher.replaceChildren(icon('bag'));
        launcher.title = out ? '基米外出中' : '显示基米';
        launcher.setAttribute('aria-label', launcher.title);
      },
      extraMenu: icon => ['-', { name: '收起基米', run() {
        launcher.replaceChildren(icon('cat'));
        hide(true);
      }}],
    });
  } catch (e) { destroy(); throw e; }

  const signal = runtime.signal;
  // 只在基米菜单激活时响应外部点击，不接管宿主网页的右键、滚轮或快捷键。
  window.addEventListener('pointerdown', e => {
    if (app.menuOpen && !e.composedPath().includes(host)) app.closeMenu();
  }, {capture: true, passive: true, signal});
  function hide(collapsed = false) {
    if (destroyed) return;
    if (stage.hidden) {
      if (!collapsed) launcher.hidden = true;
      return;
    }
    app.closeMenu();
    runtime.pause();
    hadSound = app.sound.on;
    stage.hidden = true; launcher.hidden = !collapsed;
    host.toggleAttribute('data-minimized', true);
    app.sound.on = false;
    if (options.onHide) options.onHide();
  }
  function show() {
    if (destroyed || !stage.hidden) return;
    stage.hidden = false; launcher.hidden = !app.away;
    host.toggleAttribute('data-minimized', false);
    app.sound.on = hadSound;
    runtime.resume();
  }
  return Object.freeze({
    show, hide: () => hide(), destroy,
    get visible() { return !destroyed && !stage.hidden; },
    get state() { return app ? { ...app.jimi.state, fish: app.snapshot().state.fish } : null; },
    say(text, ms) { if (app) app.jimi.say(String(text).slice(0,100), bounded(ms, 200, 30000, 2600)); },
    act(name) {
      if (app && ['pat','idle','walk','run','hop','doze','arch','tease','butterfly'].includes(name))
        app.jimi.do(name);
    },
    feed() { return app?.feed() ?? false; },
    openShop(view) { if (app) { show(); app.openShop(view === 'earn' ? 'earn' : 'food'); } },
  });
}
export default mount;
