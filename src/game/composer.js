/**
 * The zhuyin composer -- a working miniature of a Taiwanese IME.
 *
 * Real behavior, deliberately: a syllable has at most one initial, one medial
 * and one final; typing a second one of a kind replaces the first; and a tone
 * key COMMITS the syllable, exactly like pressing a tone in Microsoft Bopomofo.
 * Space is tone one. That is the muscle memory the game is trying to build, so
 * the game must not invent a friendlier version of it.
 *
 * Pure logic, no DOM -- tests/composer.test.js drives it directly.
 */

import { BY_KEY, TONE_BY_KEY, BY_GLYPH } from '../data/zhuyin.js';

export function emptyBuffer() {
  return { initial: null, medial: null, final: null };
}

export function createComposer() {
  let syllables = [];       // committed: [{ parts: 'ㄇㄚ', tone: 1 }]
  let buffer = emptyBuffer();
  let keyLog = [];

  function bufferParts() {
    return [buffer.initial, buffer.medial, buffer.final].filter(Boolean).join('');
  }

  function bufferEmpty() {
    return !buffer.initial && !buffer.medial && !buffer.final;
  }

  /**
   * Feed one key.
   * @returns {{type:string, glyph?:string, tone?:number, syllable?:object, rejected?:string}}
   */
  function press(key) {
    keyLog.push(key);

    const tone = TONE_BY_KEY.get(key) || (key === ' ' ? TONE_BY_KEY.get(' ') : null);
    if (tone) {
      if (bufferEmpty()) return { type: 'noop', reason: 'nothing to tone' };
      const syllable = { parts: bufferParts(), tone: tone.number };
      syllables.push(syllable);
      buffer = emptyBuffer();
      return { type: 'commit', syllable, tone: tone.number };
    }

    const symbol = BY_KEY.get(key);
    if (!symbol) return { type: 'noop', reason: 'no rune on that key' };

    const slot = symbol.cls;               // 'initial' | 'medial' | 'final'
    const replaced = buffer[slot];
    buffer[slot] = symbol.glyph;
    return { type: 'input', glyph: symbol.glyph, slot, replaced };
  }

  /** Remove the most recent thing typed: buffer part first, then a syllable. */
  function backspace() {
    if (buffer.final) { buffer.final = null; return { type: 'delete', slot: 'final' }; }
    if (buffer.medial) { buffer.medial = null; return { type: 'delete', slot: 'medial' }; }
    if (buffer.initial) { buffer.initial = null; return { type: 'delete', slot: 'initial' }; }
    if (syllables.length) {
      const removed = syllables.pop();
      // Uncommitting puts the syllable back in the buffer, tone dropped.
      buffer = emptyBuffer();
      for (const glyph of removed.parts) {
        const sym = BY_GLYPH.get(glyph);
        if (sym) buffer[sym.cls] = glyph;
      }
      return { type: 'uncommit', syllable: removed };
    }
    return { type: 'noop', reason: 'empty' };
  }

  function reset() {
    syllables = [];
    buffer = emptyBuffer();
    keyLog = [];
  }

  return {
    press,
    backspace,
    reset,
    get syllables() { return syllables.map((s) => ({ ...s })); },
    get buffer() { return { ...buffer }; },
    get keys() { return [...keyLog]; },
    isEmpty: () => syllables.length === 0 && bufferEmpty(),
    /** Everything typed so far, formatted the way Taiwanese text writes it. */
    display: () => [...syllables.map(formatSyllable), bufferParts()].filter(Boolean).join(' '),
    /** Committed syllables only, as `[[parts, tone], ...]` for comparison. */
    toPairs: () => syllables.map((s) => [s.parts, s.tone]),
  };
}

/** `{parts:'ㄇㄚ', tone:2}` -> `'ㄇㄚˊ'`; neutral tone leads, per convention. */
export function formatSyllable(s) {
  if (s.tone === 1) return s.parts;
  if (s.tone === 5) return `˙${s.parts}`;
  return s.parts + { 2: 'ˊ', 3: 'ˇ', 4: 'ˋ' }[s.tone];
}

/** Compare what the player composed against a word's `syllables`. */
export function matchesTarget(pairs, target) {
  if (pairs.length !== target.length) return false;
  return pairs.every(([parts, tone], i) => parts === target[i][0] && tone === target[i][1]);
}

/**
 * How far into the target the player is, for progressive feedback.
 * Returns the number of leading syllables that are already correct.
 */
export function correctPrefix(pairs, target) {
  let n = 0;
  while (n < pairs.length && n < target.length
    && pairs[n][0] === target[n][0] && pairs[n][1] === target[n][1]) n += 1;
  return n;
}

/** True if what has been typed so far could still become the target. */
export function stillViable(composer, target) {
  const pairs = composer.toPairs();
  if (pairs.length > target.length) return false;
  if (correctPrefix(pairs, target) !== pairs.length) return false;
  const buf = composer.buffer;
  const next = target[pairs.length];
  if (!next) return true;
  const wanted = next[0];
  const typed = [buf.initial, buf.medial, buf.final].filter(Boolean).join('');
  return wanted.startsWith(typed);
}
