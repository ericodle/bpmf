/**
 * Keyboard and touch input.
 *
 * Two things share the keyboard: walking around (arrows / WASD) and typing
 * zhuyin (every letter key). Only one consumer is active at a time -- the
 * overworld releases the keyboard when a battle or menu opens -- so a `mode`
 * flag decides who gets the event rather than both fighting over it.
 */

import { normalizeKey } from '../data/keyboard.js';
import { bus } from '../core/events.js';
import { unlock } from '../core/audio.js';

const held = new Set();
let mode = 'overworld';   // 'overworld' | 'typing' | 'menu' | 'locked'
let listeners = [];

export const DIR_KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
};

export function setMode(next) { mode = next; }
export function getMode() { return mode; }
export function heldDirs() { return [...held]; }
export function clearHeld() { held.clear(); }

function onKeyDown(event) {
  unlock();
  const code = event.code;

  // Global keys work in every mode.
  if (code === 'Escape') {
    event.preventDefault();
    bus.emit('input:escape');
    return;
  }

  if (mode === 'overworld') {
    const dir = DIR_KEYS[code];
    if (dir) {
      event.preventDefault();
      held.add(dir);
      return;
    }
    if (code === 'Space' || code === 'Enter' || code === 'KeyE') {
      event.preventDefault();
      bus.emit('input:interact');
      return;
    }
    if (code === 'KeyM') { event.preventDefault(); bus.emit('input:map'); return; }
    if (code === 'KeyI') { event.preventDefault(); bus.emit('input:inventory'); return; }
    if (code === 'KeyH') { event.preventDefault(); bus.emit('input:hint'); return; }
    return;
  }

  if (mode === 'typing') {
    if (code === 'Backspace') { event.preventDefault(); bus.emit('type:backspace'); return; }
    if (code === 'Enter') { event.preventDefault(); bus.emit('type:submit'); return; }
    if (code === 'Tab') { event.preventDefault(); bus.emit('type:hint'); return; }
    const key = normalizeKey(event);
    const char = event.key && event.key.length === 1 ? event.key.toLowerCase() : null;
    if (key || char) {
      event.preventDefault();
      // `key` is the physical position (which rune it would type on a Taiwanese
      // board); `char` is the character the player's own layout produces. Key
      // drills want the first, spelling drills want the second.
      bus.emit('type:key', { key, char });
    }
    return;
  }

  if (mode === 'menu') {
    const dir = DIR_KEYS[code];
    if (dir) { event.preventDefault(); bus.emit('menu:move', dir); return; }
    if (code === 'Enter' || code === 'Space') { event.preventDefault(); bus.emit('menu:select'); return; }
  }
}

function onKeyUp(event) {
  const dir = DIR_KEYS[event.code];
  if (dir) held.delete(dir);
}

function onBlur() { held.clear(); }

export function attachInput(target = window) {
  detachInput();
  const kd = (e) => onKeyDown(e);
  const ku = (e) => onKeyUp(e);
  const bl = () => onBlur();
  target.addEventListener('keydown', kd);
  target.addEventListener('keyup', ku);
  target.addEventListener('blur', bl);
  listeners = [
    () => target.removeEventListener('keydown', kd),
    () => target.removeEventListener('keyup', ku),
    () => target.removeEventListener('blur', bl),
  ];
}

export function detachInput() {
  listeners.forEach((off) => off());
  listeners = [];
  held.clear();
}

/**
 * Bind an on-screen d-pad. Each button reports press/release so holding to
 * walk works the same as on a keyboard.
 */
export function bindTouchPad(root) {
  if (!root) return;
  root.querySelectorAll('[data-dir]').forEach((btn) => {
    const dir = btn.dataset.dir;
    const press = (e) => { e.preventDefault(); unlock(); held.add(dir); btn.classList.add('is-down'); };
    const release = (e) => { e.preventDefault(); held.delete(dir); btn.classList.remove('is-down'); };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
  });
  root.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      unlock();
      bus.emit(`input:${btn.dataset.action}`);
    });
  });
}
