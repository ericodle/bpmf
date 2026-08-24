/**
 * The Dojo: practice without consequences.
 *
 * Four drills, all built from the same challenge generator the campaign uses,
 * so anything practiced here counts toward mastery and feeds the same heat
 * map. Review is scheduled by the SRS; the rest are score attacks.
 */

import { el, clear, registerModal } from './dom.js';
import { openPanel } from './menus.js';
import { createKeyboardView } from './keyboardView.js';
import { bus } from '../core/events.js';
import { getState, update } from '../core/store.js';
import { grade as gradeRune, reviewQueue, dueNow } from '../core/srs.js';
import { setMode, getMode } from '../engine/input.js';
import { sfx, speak, playMusic, stopMusic, currentMusic } from '../core/audio.js';
import { makeRng } from '../core/rng.js';
import { generate, grade, expectedKeys, hintKeys, KIND_LABELS } from '../game/challenges.js';
import { createComposer, formatSyllable } from '../game/composer.js';

export const DRILLS = {
  review: {
    name: 'Review',
    blurb: 'Whatever you are closest to forgetting, in the order you should see it.',
    kinds: ['key', 'sound', 'roman'],
    timed: false,
    length: 20,
  },
  speed: {
    name: 'Speed Drill',
    blurb: 'Sixty seconds. See a rune, hit its key. Nothing else.',
    kinds: ['key'],
    timed: true,
    seconds: 60,
  },
  forge: {
    name: 'Word Forge',
    blurb: 'Type whole words, tone and all, like you would in a real IME.',
    kinds: ['compose'],
    timed: false,
    length: 12,
  },
  ear: {
    name: 'Tone Ear',
    blurb: 'Five roofs, one house. Hear it, name it.',
    kinds: ['tone'],
    timed: false,
    length: 15,
  },
};

export function openDojo(host) {
  return openPanel(host, {
    title: 'The Dojo',
    subtitle: 'Practice. Nothing here can kill you.',
    body: (close) => buildDojoMenu(host, close),
  });
}

function buildDojoMenu(host, close) {
  const body = el('div', { class: 'dojo-menu' });
  const state = getState();
  const known = Object.keys(state.progress.runes);
  const due = dueNow(known, state.progress.runes).length;

  body.append(el('p', { class: 'muted' },
    known.length
      ? `${known.length} runes learned, ${due} due for review.`
      : 'Learn a rune in the campaign first -- the Dojo drills what you already have.'));

  for (const [id, drill] of Object.entries(DRILLS)) {
    const best = state.stats.drillBest[id];
    body.append(el('button', {
      class: 'menu-item', type: 'button', disabled: known.length === 0,
      onclick: () => {
        sfx('select');
        close(id);
        runDrill(host, id);
      },
    },
      el('span', { class: 'menu-item-label' }, drill.name),
      el('span', { class: 'menu-item-hint' }, drill.blurb),
      best ? el('span', { class: 'menu-item-best' }, `best ${best}`) : null,
    ));
  }

  return body;
}

/** Run one drill to completion, then show a result card. */
export function runDrill(host, drillId) {
  return new Promise((resolve) => {
    const drill = DRILLS[drillId];
    const state = getState();
    const known = Object.keys(state.progress.runes);
    if (!known.length) return resolve(null);

    const rng = makeRng((Date.now() ^ 0x2f6e1a3b) >>> 0);
    const previousMode = getMode();
    const previousMusic = currentMusic();
    setMode('typing');
    playMusic('battle');

    let index = 0;
    let correct = 0;
    let answered = 0;
    let streak = 0;
    let bestStreak = 0;
    let locked = false;
    let current = null;
    let composer = createComposer();
    let letters = '';
    let startedAt = 0;
    let remaining = (drill.seconds || 0) * 1000;
    let ticker = null;
    const offs = [];
    const queue = drill.kinds.includes('key') || drill.kinds.includes('sound') || drill.kinds.includes('roman')
      ? reviewQueue(known, state.progress.runes)
      : known;

    const scoreNode = el('span', { class: 'drill-score' }, '0');
    const progressNode = el('span', { class: 'drill-progress' }, '');
    const streakNode = el('span', { class: 'drill-streak' }, '');
    const promptGlyph = el('div', { class: 'prompt-glyph' });
    const promptCaption = el('div', { class: 'prompt-caption' });
    const instruction = el('div', { class: 'prompt-instruction' });
    const answerNode = el('div', { class: 'battle-answer' }, '_');
    const feedback = el('div', { class: 'battle-feedback', role: 'status', 'aria-live': 'polite' }, ' ');
    const kindBadge = el('span', { class: 'battle-kind' }, '');
    const keyboard = createKeyboardView({ onKey: (k) => onKey({ key: k, char: k }) });
    keyboard.setHints(state.settings.hints);
    keyboard.setUnlocked(known);

    const root = el('div', {
      class: 'drill', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${drill.name} drill`,
    },
      el('div', { class: 'drill-box' },
        el('header', { class: 'drill-head' },
          el('h2', {}, drill.name),
          el('div', { class: 'drill-meters' }, scoreNode, progressNode, streakNode),
          el('button', { class: 'btn', type: 'button', onclick: () => finish() }, 'Stop (Esc)'),
        ),
        el('div', { class: 'battle-prompt' },
          el('div', { class: 'prompt-head' }, kindBadge),
          promptGlyph, promptCaption, instruction),
        answerNode,
        feedback,
        keyboard.root,
      ),
    );
    host.append(root);

    function next() {
      if (drill.length && index >= drill.length) return finish();
      composer = createComposer();
      letters = '';
      const kind = drill.kinds[index % drill.kinds.length];
      const pool = queue.length ? rotate(queue, index) : known;
      current = generate(kind, {
        pool, unlocked: known, records: getState().progress.runes, rng, maxZone: 10,
      });
      index += 1;

      kindBadge.textContent = KIND_LABELS[current.kind] || current.kind;
      clear(promptGlyph); clear(promptCaption);
      if (current.prompt.glyph) promptGlyph.append(el('span', { class: 'glyph-big' }, current.prompt.glyph));
      else if (current.prompt.hanzi) promptGlyph.append(el('span', { class: 'glyph-hanzi' }, current.prompt.hanzi));
      else if (current.prompt.sound) promptGlyph.append(el('span', { class: 'glyph-sound' }, `"${current.prompt.sound}"`));
      const bits = [current.prompt.gloss, current.prompt.pinyin, current.prompt.zhuyin, current.prompt.caption].filter(Boolean);
      promptCaption.textContent = bits.join('   ·   ');
      instruction.textContent = current.prompt.instruction || '';
      answerNode.textContent = '_';
      startedAt = performance.now();
      updateMeters();
      highlight();
      bus.emit('challenge:asked', {
        source: 'dojo',
        challenge: current,
        expected: () => expectedKeys(current, composer),
      });
      if ((current.kind === 'sound' || current.kind === 'tone') && current.speak) speak(current.speak);
    }

    function rotate(arr, n) {
      if (!arr.length) return arr;
      const at = n % arr.length;
      return [...arr.slice(at), ...arr.slice(0, at)];
    }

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

    function updateMeters() {
      scoreNode.textContent = String(correct);
      if (drill.timed) progressNode.textContent = `${Math.ceil(remaining / 1000)}s`;
      else if (drill.length) progressNode.textContent = `${Math.min(index, drill.length)}/${drill.length}`;
      streakNode.textContent = streak >= 3 ? `streak ${streak}` : '';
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
        renderAnswer(); highlight();
        if (composer.toPairs().length >= current.answer.target.length) submit({ pairs: composer.toPairs() });
      }
    }

    function submit(response) {
      if (locked) return;
      locked = true;
      const ms = performance.now() - startedAt;
      const result = grade(current, response);
      answered += 1;
      update((s) => {
        for (const id of current.runeIds) {
          s.progress.runes[id] = gradeRune(s.progress.runes[id], { correct: result.correct, ms });
        }
        s.stats.answers += 1;
        if (result.correct) {
          s.stats.correct += 1;
          if (!s.stats.fastestMs || ms < s.stats.fastestMs) s.stats.fastestMs = Math.round(ms);
        }
      });

      if (result.correct) {
        correct += 1; streak += 1; bestStreak = Math.max(bestStreak, streak);
        sfx('correct');
        feedback.className = 'battle-feedback is-good';
        feedback.textContent = ms < current.parMs ? 'Fast.' : 'Right.';
      } else {
        streak = 0;
        sfx('wrong');
        feedback.className = 'battle-feedback is-bad';
        feedback.textContent = `It was ${result.expected}.`;
        if (current.input === 'key') keyboard.flash(current.answer.keys[0], 'bad');
        keyboard.highlight(expectedKeys(current, composer));
      }
      updateMeters();
      setTimeout(() => {
        if (!root.isConnected) return;
        locked = false;
        feedback.className = 'battle-feedback';
        next();
      }, result.correct ? 320 : 1200);
    }

    function finish() {
      if (!root.isConnected) return;
      release();
      clearInterval(ticker);
      offs.forEach((off) => off());
      keyboard.destroy();
      root.remove();
      setMode(previousMode === 'typing' ? 'overworld' : previousMode);

      const score = drill.timed ? correct : Math.round((correct / Math.max(1, answered)) * 100);
      update((s) => {
        const prev = s.stats.drillBest[drillId] || 0;
        if (score > prev) s.stats.drillBest[drillId] = score;
      });
      if (previousMusic) playMusic(previousMusic); else stopMusic();
      showResult(host, drill, { correct, answered, bestStreak, score, timed: drill.timed })
        .then(() => resolve({ correct, answered, bestStreak, score }));
    }

    const release = registerModal(() => finish(), () => finish());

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
    if (drill.timed) {
      ticker = setInterval(() => {
        remaining -= 200;
        updateMeters();
        if (remaining <= 0) finish();
      }, 200);
    }
    next();
  });
}

function showResult(host, drill, { correct, answered, bestStreak, score, timed }) {
  const accuracy = answered ? Math.round((correct / answered) * 100) : 0;
  const body = el('div', { class: 'drill-result' },
    el('div', { class: 'stat-grid' },
      el('div', { class: 'stat' }, el('span', { class: 'stat-value' }, String(correct)), el('span', { class: 'stat-label' }, 'correct')),
      el('div', { class: 'stat' }, el('span', { class: 'stat-value' }, `${accuracy}%`), el('span', { class: 'stat-label' }, 'accuracy')),
      el('div', { class: 'stat' }, el('span', { class: 'stat-value' }, `x${bestStreak}`), el('span', { class: 'stat-label' }, 'best streak')),
      el('div', { class: 'stat' }, el('span', { class: 'stat-value' }, timed ? String(score) : `${score}%`), el('span', { class: 'stat-label' }, 'score')),
    ),
  );
  return openPanel(host, { title: `${drill.name} -- done`, body });
}
