import { mount } from './index.js';

// 经典 script 自动挂载一次。ES 模块版由调用方决定挂载时机。
const script = document.currentScript;
if (!window.JimiPet) {
  const opt = script?.dataset || {};
  let current;
  const api = {
    mount(options) {
      return current ||= mount({ ...options, onDestroy() { current = null; options?.onDestroy?.(); } });
    },
    destroy() { current?.destroy(); },
    get instance() { return current; },
  };
  window.JimiPet = api;
  const start = () => {
    api.mount({
      size: opt.size, bottom: opt.bottom, zIndex: opt.zIndex, position: opt.position,
      storageKey: opt.storageKey, storage: opt.storage !== 'false',
      sound: opt.sound == null ? undefined : opt.sound === 'true', nonce: script?.nonce,
    });
  };
  if (opt.auto !== 'false') {
    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start, { once: true });
  }
}
