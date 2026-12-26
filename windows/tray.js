import {invoke} from '@tauri-apps/api/core';
import {listen} from '@tauri-apps/api/event';
import {trayIcon} from './tray-icons.js';

const art = window.createPetArt();
const menu = document.getElementById('context');
const promptBox = document.getElementById('prompt');
const error = document.getElementById('error');
const item = action => document.querySelector('[data-action="' + action + '"]');
let current, busy, errorTimer;

for (const b of menu.querySelectorAll('.choices button')) {
  const action = b.dataset.action;
  if (action !== 'toggle') b.prepend(action === 'shop' ? art.icon('shop') : trayIcon(action));
}

function balance(root, n) {
  const el = root.querySelector('.balance');
  el.hidden = !Number.isSafeInteger(n);
  if (el.hidden) return;
  const icon = art.fishIcon();
  icon.style.removeProperty('width');
  el.title = n + ' 条小鱼干';
  el.replaceChildren(icon, root === menu && n > 9999 ? '9999+' : String(n));
}

// 托盘只读余额，所有交易均由桌宠窗口处理。
function updateWallet() {
  let fish;
  try { fish = JSON.parse(localStorage.getItem('jimi-care'))?.fish; } catch {}
  balance(menu, fish);
}
addEventListener('storage', e => {
  if (!menu.hidden && e.key === 'jimi-care') updateWallet();
});

function updateMenu(view) {
  const toggle = item('toggle');
  toggle.querySelector('span').textContent = view.visible ? '隐藏基米' : '显示基米';
  toggle.querySelector('canvas')?.remove();
  toggle.prepend(trayIcon(view.visible ? 'hide' : 'toggle'));
  item('screen').hidden = !view.multi;
  for (const name of ['pass','auto','top']) {
    item(name).setAttribute('aria-checked', String(view[name]));
  }
}

async function perform(action) {
  const id = current;
  if (id == null || (busy === id && action !== 'cancel')) return;
  busy = id;
  try {
    const next = await invoke('popup_action', {id, action});
    if (id !== current) return;
    if (next) updateMenu(next);
    else current = null;
  } catch (e) {
    if (id !== current) return;
    error.textContent = String(e);
    error.hidden = false;
    clearTimeout(errorTimer);
    errorTimer = setTimeout(() => { error.hidden = true; }, 2300);
  } finally {
    if (busy === id) busy = null;
  }
}

async function present({id, view}) {
  current = id;
  error.hidden = true;
  menu.hidden = view.kind !== 'menu';
  promptBox.hidden = !menu.hidden;
  if (!menu.hidden) {
    updateWallet();
    updateMenu(view);
    document.activeElement?.blur();
    window.scrollTo(0, 0);
  } else {
    const confirm = view.kind === 'confirm';
    document.getElementById('subject').textContent = confirm ? '导入存档？' : view.title;
    document.getElementById('message').textContent = confirm ? '导入后会覆盖当前进度。' : view.message;
    balance(promptBox, view.fish);
    item('cancel').hidden = !confirm;
    item('accept').textContent = confirm ? '导入' : '知道了';
  }
  const panel = menu.hidden ? promptBox : menu;
  const height = Math.ceil(panel.getBoundingClientRect().height);
  try {
    await invoke('popup_layout', {id, height});
    if (current === id && panel === promptBox) {
      item(view.kind === 'confirm' ? 'cancel' : 'accept').focus();
    }
  } catch {
    if (current === id) await perform('cancel');
  }
}

document.addEventListener('click', e => {
  const button = e.target.closest('button[data-action]');
  if (button) perform(button.dataset.action);
});
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    e.preventDefault();
    perform('cancel');
    return;
  }
  if (!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Tab','Home','End'].includes(e.key)) return;
  e.preventDefault();
  const panel = menu.hidden ? promptBox : menu;
  const buttons = [...panel.querySelectorAll('button:not([hidden])')];
  const i = buttons.indexOf(document.activeElement);
  const last = buttons.length - 1;
  const prev = e.key === 'ArrowUp' || e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey);
  const next = prev ? (i <= 0 ? last : i - 1) : (i + 1) % buttons.length;
  buttons[e.key === 'Home' ? 0 : e.key === 'End' ? last : next].focus();
});

listen('jimi-popup', ({payload}) => present(payload), {target:'tray'})
  .then(() => invoke('popup_ready'));
