/** Tiny DOM helpers. No framework; the game is not big enough to need one. */

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k in node && k !== 'list') node[k] = v;
    else node.setAttribute(k, v);
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

export function show(node, visible = true) {
  node.hidden = !visible;
  node.classList.toggle('is-hidden', !visible);
}

/* ---------- modal stack ----------
 *
 * Dialogs, panels, rune cards, gate puzzles and battles all want Escape.
 * Without a stack they each add their own document listener and a single press
 * closes all of them at once. One listener, one stack, top wins -- and because
 * it runs in the capture phase it also keeps Escape from reaching the game's
 * global handler, so pausing cannot happen underneath an open menu.
 */

const modalStack = [];
let escapeBound = false;

function bindEscape() {
  if (escapeBound) return;
  document.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape') return;
    const top = modalStack[modalStack.length - 1];
    if (!top) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    top.onEscape?.();
  }, true);
  escapeBound = true;
}

/**
 * Register a modal.
 *
 * `onEscape` runs only while this modal is on top. `dispose` is the forced
 * teardown used by `dismissAllModals` -- it must actually remove the thing,
 * even when Escape would have refused (a battle, say). Defaults to `onEscape`.
 *
 * @returns {() => void} release
 */
export function registerModal(onEscape, dispose = null) {
  bindEscape();
  const entry = { onEscape, dispose: dispose || onEscape };
  modalStack.push(entry);
  return () => {
    const i = modalStack.indexOf(entry);
    if (i >= 0) modalStack.splice(i, 1);
  };
}

/**
 * Tear down every open modal, top first.
 *
 * Needed because changing zones empties the overlay element, and a modal whose
 * DOM is removed without releasing its registration would sit on the stack
 * forever, silently eating every future Escape press.
 */
export function dismissAllModals() {
  let guard = 32;
  while (modalStack.length && guard-- > 0) {
    const top = modalStack[modalStack.length - 1];
    const depth = modalStack.length;
    try { top.dispose?.(); } catch (err) { console.warn('[modal] dispose failed', err); }
    // A modal that declines to close (a battle refuses Escape) is forced off.
    if (modalStack.length >= depth) modalStack.pop();
  }
}

/** How many modals are open. Zero means the world has the keyboard. */
export function modalDepth() {
  return modalStack.length;
}
