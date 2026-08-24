/** Small pieces of chrome shared by the HUD and the battle screen. */

import { el, clear } from './dom.js';
import { getState } from '../core/store.js';

/**
 * Draw a life bar. Past ten hearts we stop drawing pips and print a count --
 * a row of ninety hearts is unreadable and breaks the layout.
 */
export function renderHearts(node) {
  const { hp, maxHp } = getState().player;
  clear(node);
  if (maxHp > 10) {
    node.append(
      el('span', { class: 'heart is-full' }, '♥'),
      el('span', { class: 'hearts-count' }, `${hp}/${maxHp}`),
    );
    return;
  }
  for (let i = 0; i < maxHp; i++) {
    node.append(el('span', { class: `heart ${i < hp ? 'is-full' : 'is-empty'}` }, i < hp ? '♥' : '♡'));
  }
}
