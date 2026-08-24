/**
 * Gate puzzles.
 *
 * A gate is a short, unarmed test: answer N challenges in a row and it opens.
 * Getting one wrong costs no hearts -- it just resets the run, shows the right
 * answer, and lets you try again. Gates are meant to be a checkpoint you have
 * to actually know, not a wall you grind through.
 */

import { el, clear, registerModal } from '../ui/dom.js';
import { createKeyboardView } from '../ui/keyboardView.js';
import { bus } from '../core/events.js';
import { getState, update } from '../core/store.js';
import { grade as gradeRune } from '../core/srs.js';
import { setMode, getMode } from '../engine/input.js';
import { sfx, speak } from '../core/audio.js';
import { makeRng } from '../core/rng.js';
import { generate, grade, expectedKeys, hintKeys, KIND_LABELS } from './challenges.js';
import { createComposer, formatSyllable } from './composer.js';

const GATE_KINDS = {
  gateKey: { kinds: ['key'], need: 3, title: 'Rune Gate', resetOnFail: true },
  gateWord: { kinds: ['compose'], need: 2, title: 'Word Gate', resetOnFail: true },
  gateTone: { kinds: ['tone'], need: 3, title: 'Tone Gate', resetOnFail: true },
  gatePhrase: { kinds: ['phrase'], need: 1, title: 'Sentence Gate', resetOnFail: true },
};

/**
 * The three questions a trophy shrine asks: what does it say, where does it
 * live, and say it back to me. Tones cannot be spelled in letters, so they get
 * a second listening question instead.
 */
function trialConfig(runeId) {
  const isTone = /^tone[1-5]$/.test(runeId);
  return {
    kinds: isTone ? ['key', 'tone', 'tone'] : ['key', 'sound', 'roman'],
    need: 3,
    title: 'The Trophy Shrine',
    // A slip here repeats the question rather than wiping the run: this is the
    // moment the rune is being learned, not an exam.
    resetOnFail: false,
  };
}

/**
 * @returns {Promise<boolean>} true if the gate opened / the shrine yielded
 */
export function runPuzzle({ host, challenge = 'gateKey', prompt = '', trial = null, pool, unlocked, maxZone = 10 }) {
  return new Promise((resolve) => {
    const config = trial ? trialConfig(trial.runeId) : (GATE_KINDS[challenge] || GATE_KINDS.gateKey);
    const rng = makeRng((Date.now() ^ 0x51ed270b) >>> 0);
    const previousMode = getMode();
    setMode('typing');

    let solved = 0;
    let current = null;
    let composer = createComposer();
    let letters = '';
    let locked = false;
    const offs = [];

    const pips = el('div', { class: 'puzzle-pips' });
    const promptGlyph = el('div', { class: 'prompt-glyph' });
    const promptCaption = el('div', { class: 'prompt-caption' });
    const instruction = el('div', { class: 'prompt-instruction' });
    const answerNode = el('div', { class: 'battle-answer' }, '_');
    const feedback = el('div', { class: 'battle-feedback', role: 'status', 'aria-live': 'polite' }, ' ');
    const keyboard = createKeyboardView({ onKey: (k) => onKey({ key: k, char: k }) });
    keyboard.setHints(getState().settings.hints);
    keyboard.setUnlocked(unlocked);

    const promptText = trial
      ? `Give ${trial.glyph} back to the shrine: its sound, its key, and its name.`
      : prompt;
    const root = el('div', {
      class: `puzzle ${trial ? 'is-trial' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': config.title,
    },
      el('div', { class: 'puzzle-box' },
        el('h2', {}, config.title),
        trial ? el('div', { class: 'trial-glyph' }, trial.glyph) : null,
        el('p', { class: 'puzzle-prompt' }, promptText),
        pips,
        el('div', { class: 'battle-prompt' },
          el('div', { class: 'prompt-head' }, el('span', { class: 'battle-kind' }, KIND_LABELS[config.kind])),
          promptGlyph, promptCaption, instruction),
        answerNode,
        feedback,
        keyboard.root,
        el('div', { class: 'puzzle-actions' },
          el('button', { class: 'btn', type: 'button', onclick: () => finish(false) }, 'Walk away (Esc)'),
        ),
      ),
    );
    host.append(root);

    function renderPips() {
      clear(pips);
      for (let i = 0; i < config.need; i++) {
        pips.append(el('span', { class: `pip ${i < solved ? 'is-on' : ''}` }));
      }
    }

    function next() {
      composer = createComposer();
      letters = '';
      const kind = config.kinds[solved % config.kinds.length];
      current = generate(kind, {
        pool, unlocked, records: getState().progress.runes, rng, maxZone,
      });
      clear(promptGlyph);
      clear(promptCaption);
      if (current.prompt.glyph) promptGlyph.append(el('span', { class: 'glyph-big' }, current.prompt.glyph));
      else if (current.prompt.hanzi) promptGlyph.append(el('span', { class: 'glyph-hanzi' }, current.prompt.hanzi));
      else if (current.prompt.sound) promptGlyph.append(el('span', { class: 'glyph-sound' }, `"${current.prompt.sound}"`));
      const bits = [current.prompt.gloss, current.prompt.pinyin, current.prompt.zhuyin, current.prompt.caption]
        .filter(Boolean);
      if (bits.length) promptCaption.textContent = bits.join('   ·   ');
      instruction.textContent = current.prompt.instruction || '';
      root.querySelector('.battle-kind').textContent = KIND_LABELS[current.kind] || current.kind;
      answerNode.textContent = '_';
      startedAt = performance.now();
      highlight();
      bus.emit('challenge:asked', {
        source: 'gate',
        challenge: current,
        expected: () => expectedKeys(current, composer),
      });
      if (current.kind === 'sound' && current.speak) speak(current.speak);
    }

    let startedAt = performance.now();

    function highlight() {
      const state = getState();
      keyboard.highlight(hintKeys(current, composer, state.settings, state.progress.runes));
    }

    function renderAnswer() {
      if (!current) return;
      if (current.input === 'letters') { answerNode.textContent = letters || '_'; return; }
      if (current.input === 'compose') {
        const parts = composer.syllables.map(formatSyllable);
        const buf = composer.buffer;
        const pending = [buf.initial, buf.medial, buf.final].filter(Boolean).join('');
        answerNode.textContent = [...parts, pending].filter(Boolean).join(' ') || '_';
      }
    }

    function onKey(payload) {
      if (locked || !current) return;
      const { key, char } = payload || {};
      if (current.input === 'key') {
        if (!key) return;
        keyboard.flash(key, 'good');
        submit({ key });
      } else if (current.input === 'letters') {
        const ch = char || key;
        if (!ch || !/^[a-zü]$/i.test(ch)) return;
        letters += ch.toLowerCase();
        renderAnswer();
      } else if (current.input === 'compose') {
        if (!key) return;
        const r = composer.press(key);
        if (r.type === 'noop') return;
        sfx('type');
        renderAnswer();
        highlight();
        if (composer.toPairs().length >= current.answer.target.length) submit({ pairs: composer.toPairs() });
      }
    }

    function submit(response) {
      if (locked) return;
      const ms = performance.now() - startedAt;
      const result = grade(current, response);
      locked = true;
      update((s) => {
        for (const id of current.runeIds) {
          s.progress.runes[id] = gradeRune(s.progress.runes[id], { correct: result.correct, ms });
        }
        s.stats.answers += 1;
        if (result.correct) s.stats.correct += 1;
      });

      if (result.correct) {
        solved += 1;
        renderPips();
        sfx('correct');
        feedback.className = 'battle-feedback is-good';
        feedback.textContent = solved >= config.need ? 'The gate grinds open.' : 'The lock turns.';
        if (solved >= config.need) {
          sfx('gate');
          setTimeout(() => finish(true), 900);
          return;
        }
      } else {
        if (config.resetOnFail) solved = 0;
        renderPips();
        sfx('wrong');
        feedback.className = 'battle-feedback is-bad';
        feedback.textContent = config.resetOnFail
          ? `Not quite -- it was ${result.expected}. Start again.`
          : `Not quite -- it was ${result.expected}. Once more.`;
      }
      setTimeout(() => { locked = false; feedback.className = 'battle-feedback'; next(); }, result.correct ? 500 : 1500);
    }

    const release = registerModal(() => finish(false), () => finish(false));

    function finish(opened) {
      release();
      offs.forEach((off) => off());
      keyboard.destroy();
      root.remove();
      setMode(previousMode === 'typing' ? 'overworld' : previousMode);
      resolve(opened);
    }

    offs.push(bus.on('type:key', onKey));
    offs.push(bus.on('type:backspace', () => {
      if (!current) return;
      if (current.input === 'letters') letters = letters.slice(0, -1);
      else if (current.input === 'compose') composer.backspace();
      renderAnswer(); highlight();
    }));
    offs.push(bus.on('type:submit', () => {
      if (!current || locked) return;
      if (current.input === 'letters') submit({ letters });
      else if (current.input === 'compose') submit({ pairs: composer.toPairs() });
    }));
    renderPips();
    next();
  });
}
