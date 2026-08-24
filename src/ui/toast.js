/**
 * Corner toasts, for things worth noticing but not worth interrupting for --
 * achievements, mostly. Never modal, never blocking, auto-dismissing.
 */

import { el } from './dom.js';

let host = null;

function ensureHost() {
  if (host && host.isConnected) return host;
  host = el('div', { class: 'toast-host', 'aria-live': 'polite' });
  document.body.append(host);
  return host;
}

/** How many toasts may be on screen at once before the oldest is pushed off. */
const MAX_VISIBLE = 3;

export function toast({ title, body, hanzi = '', ms = 5200 }) {
  const host = ensureHost();
  // Clearing a zone can earn several titles at once; do not bury the screen.
  while (host.children.length >= MAX_VISIBLE) host.firstChild.remove();

  const node = el('div', { class: 'toast', role: 'status' },
    hanzi ? el('span', { class: 'toast-hanzi' }, hanzi) : null,
    el('div', { class: 'toast-text' },
      el('strong', {}, title),
      body ? el('span', {}, body) : null),
  );
  host.append(node);
  setTimeout(() => {
    node.classList.add('is-out');
    setTimeout(() => node.remove(), 400);
  }, ms);
  return node;
}
