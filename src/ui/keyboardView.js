/**
 * The on-screen Taiwanese keyboard.
 *
 * It is not a crutch -- it is the map the player is learning. It can:
 *   - show or hide the zhuyin glyphs (the `hints` setting)
 *   - highlight the key the current challenge wants
 *   - flash green/red on an answer
 *   - render a mastery heat map, so weak keys are visible at a glance
 *
 * Clicking a key emits the same event a physical press does, so the whole game
 * is playable with a mouse or on a tablet.
 */

import { ROWS, ROW_OFFSETS, keyContent, runeIdForKey } from '../data/keyboard.js';
import { el, clear } from './dom.js';
import { bus } from '../core/events.js';
import { getState } from '../core/store.js';
import { strengthOf } from '../core/srs.js';
import { runeById } from '../data/zhuyin.js';

export function createKeyboardView({ onKey = null, showSpace = true } = {}) {
  const keyNodes = new Map();
  const root = el('div', { class: 'kbd', role: 'group', 'aria-label': 'Zhuyin keyboard' });

  ROWS.forEach((row, rowIndex) => {
    const rowNode = el('div', {
      class: 'kbd-row',
      style: { paddingLeft: `${ROW_OFFSETS[rowIndex] * 2.4}rem` },
    });
    row.forEach(([key, label]) => {
      const content = keyContent(key);
      const node = el('button', {
        class: `kbd-key kbd-${content.kind}`,
        type: 'button',
        dataset: { key, kind: content.kind },
        'aria-label': `${label} ${content.label}`,
        onclick: (e) => {
          e.preventDefault();
          (onKey || ((k) => bus.emit('type:key', { key: k, char: k })))(key);
        },
      },
        el('span', { class: 'kbd-latin' }, label),
        el('span', { class: 'kbd-glyph' }, content.label || ''),
      );
      keyNodes.set(key, node);
      rowNode.append(node);
    });
    root.append(rowNode);
  });

  if (showSpace) {
    const spaceRow = el('div', { class: 'kbd-row kbd-row-space' });
    const node = el('button', {
      class: 'kbd-key kbd-space',
      type: 'button',
      dataset: { key: ' ', kind: 'tone' },
      'aria-label': 'Space, first tone',
      onclick: (e) => {
        e.preventDefault();
        (onKey || ((k) => bus.emit('type:key', { key: k, char: k })))(' ');
      },
    },
      el('span', { class: 'kbd-latin' }, 'SPACE'),
      el('span', { class: 'kbd-glyph' }, 'tone 1'),
    );
    keyNodes.set(' ', node);
    spaceRow.append(node);
    root.append(spaceRow);
  }

  let mode = 'play';   // 'play' | 'heat'

  function setHints(level) {
    root.dataset.hints = level;
  }

  function highlight(keys = []) {
    keyNodes.forEach((node) => node.classList.remove('is-wanted'));
    for (const k of keys) keyNodes.get(k)?.classList.add('is-wanted');
  }

  function flash(key, kind = 'good') {
    const node = keyNodes.get(key);
    if (!node) return;
    node.classList.remove('flash-good', 'flash-bad');
    // Force reflow so a repeated flash restarts the animation.
    void node.offsetWidth;
    node.classList.add(kind === 'good' ? 'flash-good' : 'flash-bad');
    setTimeout(() => node.classList.remove('flash-good', 'flash-bad'), 400);
  }

  function press(key, on = true) {
    keyNodes.get(key)?.classList.toggle('is-down', on);
  }

  /** Paint every key by how well the player knows its rune. */
  function showHeat(records = getState().progress.runes) {
    mode = 'heat';
    root.classList.add('is-heat');
    keyNodes.forEach((node, key) => {
      const runeId = key === ' ' ? 'tone1' : runeIdForKey(key);
      if (!runeId) { node.style.removeProperty('--heat'); return; }
      const rec = records[runeId];
      const strength = strengthOf(rec);
      node.style.setProperty('--heat', strength.toFixed(3));
      node.dataset.seen = rec && rec.seen ? '1' : '0';
      const rune = runeById(runeId);
      const label = rune?.glyph || `tone ${rune?.number}`;
      node.title = rec && rec.seen
        ? `${label} -- ${Math.round(strength * 100)}% (${rec.correct}/${rec.seen})`
        : `${label} -- not met yet`;
    });
  }

  function showPlay() {
    mode = 'play';
    root.classList.remove('is-heat');
    keyNodes.forEach((node) => { node.style.removeProperty('--heat'); node.title = ''; });
  }

  /** Grey out keys whose rune the player has not unlocked yet. */
  function setUnlocked(runeIds) {
    const set = new Set(runeIds);
    keyNodes.forEach((node, key) => {
      const runeId = key === ' ' ? 'tone1' : runeIdForKey(key);
      const known = !runeId || set.has(runeId);
      node.classList.toggle('is-locked', !known);
    });
  }

  return {
    root, keyNodes, setHints, highlight, flash, press, showHeat, showPlay, setUnlocked,
    get mode() { return mode; },
    destroy() { clear(root); root.remove(); },
  };
}
