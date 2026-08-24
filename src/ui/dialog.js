/**
 * Dialog boxes and cutscenes.
 *
 * One box, advanced with Space/Enter/click, with a typewriter reveal that a
 * second press skips. Cutscenes are the same thing full-screen with a title
 * card. `reduceMotion` turns the typewriter off.
 */

import { el, clear, registerModal } from './dom.js';
import { CHARACTERS } from '../data/story.js';
import { sprite } from '../engine/sprites.js';
import { getState } from '../core/store.js';
import { setMode, getMode } from '../engine/input.js';
import { sfx } from '../core/audio.js';

const PORTRAITS = {
  ink: 'npc_ink', zhu: 'npc_zhu', lin: 'npc_lin',
  player: 'player_down', hush: 'shade', villager: 'npc_villager',
};

/**
 * Show a sequence of lines. Resolves when the player dismisses the last one.
 * @param {HTMLElement} host
 * @param {Array<string|{speaker:string,text:string}>} lines
 * @param {{title?:string, cutscene?:boolean, art?:string}} opts
 */
export function showDialog(host, lines, opts = {}) {
  return new Promise((resolve) => {
    const normalized = lines.map((l) => (typeof l === 'string' ? { speaker: null, text: l } : l));
    if (!normalized.length) return resolve();

    const previousMode = getMode();
    setMode('locked');

    const root = el('div', {
      class: `dialog ${opts.cutscene ? 'is-cutscene' : ''}`,
      role: 'dialog', 'aria-modal': 'true', 'aria-label': opts.title || 'Dialog',
    });
    const portrait = el('div', { class: 'dialog-portrait' });
    const nameNode = el('div', { class: 'dialog-name' });
    const textNode = el('div', { class: 'dialog-text', role: 'status', 'aria-live': 'polite' });
    const hintNode = el('div', { class: 'dialog-hint' }, '▼ space');

    const box = el('div', { class: 'dialog-box' },
      portrait,
      el('div', { class: 'dialog-body' }, nameNode, textNode),
      hintNode,
    );

    if (opts.title) {
      root.append(el('div', { class: 'dialog-title' },
        el('h2', {}, opts.title),
        opts.subtitle ? el('p', {}, opts.subtitle) : null,
      ));
    }
    root.append(box);
    host.append(root);

    let index = 0;
    let typing = false;
    let timer = null;

    function renderLine() {
      const line = normalized[index];
      // A named villager overrides the cast list: villages have their own people.
      const who = line.name
        ? { name: line.name, hanzi: '', color: line.color || '#ded3f2' }
        : (line.speaker ? CHARACTERS[line.speaker] : null);
      clear(portrait);
      if (who) {
        const spriteName = PORTRAITS[line.speaker] || 'villager';
        const cv = spriteName ? sprite(spriteName) : null;
        if (cv) {
          const scaled = document.createElement('canvas');
          scaled.width = cv.width * 3;
          scaled.height = cv.height * 3;
          const c = scaled.getContext('2d');
          c.imageSmoothingEnabled = false;
          c.drawImage(cv, 0, 0, scaled.width, scaled.height);
          portrait.append(scaled);
        }
        nameNode.textContent = `${who.name}${who.hanzi ? `  ${who.hanzi}` : ''}`;
        nameNode.style.color = who.color;
        portrait.hidden = false;
      } else {
        nameNode.textContent = '';
        portrait.hidden = true;
      }

      const full = line.text;
      if (getState().settings.reducedMotion) {
        textNode.textContent = full;
        typing = false;
        return;
      }
      typing = true;
      textNode.textContent = '';
      let i = 0;
      clearInterval(timer);
      timer = setInterval(() => {
        textNode.textContent = full.slice(0, ++i);
        if (i >= full.length) { clearInterval(timer); typing = false; }
      }, 18);
    }

    function advance() {
      if (typing) {
        clearInterval(timer);
        textNode.textContent = normalized[index].text;
        typing = false;
        return;
      }
      index += 1;
      sfx('cursor');
      if (index >= normalized.length) return finish();
      renderLine();
    }

    const release = registerModal(() => { if (opts.skippable !== false) finish(); }, () => finish());

    function finish() {
      clearInterval(timer);
      release();
      document.removeEventListener('keydown', onKey, true);
      root.remove();
      setMode(previousMode === 'locked' ? 'overworld' : previousMode);
      resolve();
    }

    function onKey(e) {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        advance();
      }
    }

    document.addEventListener('keydown', onKey, true);
    root.addEventListener('click', () => advance());
    renderLine();
  });
}

/** A cutscene from src/data/story.js, by id. */
export function showCutscene(host, cutscene) {
  return showDialog(host, cutscene.lines, {
    cutscene: true,
    title: cutscene.title,
    subtitle: cutscene.subtitle,
  });
}

/**
 * A card shown when a rune is learned: glyph, sound, key, origin, mnemonic.
 * This is the actual teaching moment, so it gets room to breathe.
 */
export function showRuneCard(host, rune, { onSpeak, example = null } = {}) {
  return new Promise((resolve) => {
    const previousMode = getMode();
    setMode('locked');
    const isTone = !rune.glyph;

    const root = el('div', { class: 'rune-card-backdrop' });
    const card = el('div', { class: 'rune-card' },
      el('div', { class: 'rune-card-glyph' }, isTone ? (rune.display || 'ˉ') : rune.glyph),
      el('div', { class: 'rune-card-body' },
        el('h3', {}, isTone ? `Tone ${rune.number} -- ${rune.name}` : `${rune.standalone || rune.pinyin}  ·  /${rune.ipa}/`),
        el('p', { class: 'rune-card-sound' }, isTone ? rune.hint : rune.sound),
        el('dl', { class: 'rune-card-facts' },
          el('dt', {}, 'Key'),
          el('dd', { class: 'rune-card-key' }, isTone ? rune.keyLabel : keyLabel(rune.key)),
          isTone ? null : el('dt', {}, 'Class'),
          isTone ? null : el('dd', {}, rune.cls),
          isTone ? null : el('dt', {}, 'From'),
          isTone ? null : el('dd', {}, `${rune.origin.char}  ${rune.origin.reading} -- ${rune.origin.meaning}`),
          isTone ? el('dt', {}, 'Example') : null,
          isTone ? el('dd', {}, rune.example) : null,
        ),
        el('p', { class: 'rune-card-mnemonic' }, isTone ? `Contour ${rune.contour}` : rune.mnemonic),
        example ? el('p', { class: 'rune-card-example' },
          `as in ${example.hanzi} (${example.pinyin}) -- ${example.gloss}`) : null,
        el('div', { class: 'rune-card-actions' },
          onSpeak && example
            ? el('button', { class: 'btn', type: 'button', onclick: onSpeak }, `▶ Hear ${example.hanzi}`)
            : null,
          el('button', { class: 'btn btn-primary', type: 'button', onclick: () => finish() }, 'Learned it'),
        ),
      ),
    );
    root.append(card);
    host.append(root);

    const release = registerModal(() => finish(), () => finish());

    function finish() {
      release();
      document.removeEventListener('keydown', onKey, true);
      root.remove();
      setMode(previousMode === 'locked' ? 'overworld' : previousMode);
      resolve();
    }
    function onKey(e) {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault(); e.stopPropagation(); finish();
      }
    }
    document.addEventListener('keydown', onKey, true);
  });
}

function keyLabel(key) {
  if (key === ' ') return 'Space';
  return key.toUpperCase();
}
