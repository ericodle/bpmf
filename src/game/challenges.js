/**
 * Challenge generation and grading.
 *
 * Six drills, in the order the game introduces them:
 *
 *   key      see the rune, press its key            (shape -> position)
 *   sound    see/hear the sound, press its key      (sound -> position)
 *   roman    see the rune, spell its sound          (shape -> sound)
 *   tone     see a word, press the right tone key   (pitch -> mark)
 *   compose  see a word, type the whole syllable    (word -> full IME entry)
 *   phrase   the same, for a whole sentence
 *
 * Everything here is pure: pass in a rune pool, a word list and an RNG and get
 * back a challenge object. Battles, gates and the Dojo all use the same six,
 * which is why a rune practiced in the Dojo counts in the campaign.
 */

import { BY_GLYPH, TONE_BY_NUMBER, runeById } from '../data/zhuyin.js';
import { WORDS, PHRASES, TONE_SETS, wordZone, wordRunes, wordDisplay, wordKeys, syllableDisplay, exampleWordFor } from '../data/vocabulary.js';
import { strengthOf } from '../core/srs.js';

export const CHALLENGE_KINDS = ['key', 'sound', 'roman', 'tone', 'compose', 'phrase'];

export const KIND_LABELS = {
  key: 'Strike the key',
  sound: 'Sound to key',
  roman: 'Spell the sound',
  tone: 'Name the tone',
  compose: 'Type the word',
  phrase: 'Type the sentence',
};

/** Time a confident player should need, used for scoring and timer bars. */
export const PAR_MS = { key: 1800, sound: 2400, roman: 3200, tone: 2600, compose: 6000, phrase: 12000 };

/**
 * Pick a rune from `pool`, biased toward the ones the player is worst at.
 * Weakness weighting keeps drills from wasting time on runes already mastered
 * without ever fully retiring them.
 */
export function pickRune(pool, records = {}, rng) {
  if (!pool.length) return null;
  const weights = pool.map((id) => {
    const strength = strengthOf(records[id]);
    return 0.15 + Math.pow(1 - strength, 2) * 1.85;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng.next() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/** Words that use only runes the player has unlocked. */
export function wordsFor(unlockedRuneIds, { maxZone = 10, minSyllables = 1, maxSyllables = 3 } = {}) {
  const unlocked = new Set(unlockedRuneIds);
  return WORDS.filter((w) => {
    if (wordZone(w) > maxZone) return false;
    if (w.syllables.length < minSyllables || w.syllables.length > maxSyllables) return false;
    return wordRunes(w).every((r) => unlocked.has(r));
  });
}

export function phrasesFor(unlockedRuneIds) {
  const unlocked = new Set(unlockedRuneIds);
  return PHRASES.filter((p) => wordRunes(p).every((r) => unlocked.has(r)));
}

// --- individual builders --------------------------------------------------

function keyChallenge(runeId) {
  const rune = runeById(runeId);
  const isTone = !rune.glyph;
  const key = rune.key;
  return {
    kind: 'key',
    runeIds: [runeId],
    input: 'key',
    prompt: {
      glyph: isTone ? (rune.display || 'ˉ') : rune.glyph,
      instruction: 'Press the key this rune lives on.',
      caption: isTone ? `tone ${rune.number}` : null,
    },
    answer: { keys: [key] },
    speak: isTone ? null : null,
    hint: `It is on the ${keyName(key)} key.`,
    parMs: PAR_MS.key,
  };
}

function soundChallenge(runeId) {
  const rune = runeById(runeId);
  if (!rune.glyph) return keyChallenge(runeId);
  return {
    kind: 'sound',
    runeIds: [runeId],
    input: 'key',
    prompt: {
      sound: rune.standalone || rune.pinyin,
      ipa: rune.ipa,
      instruction: 'This is the sound. Press its key.',
      caption: rune.sound,
    },
    answer: { keys: [rune.key], glyph: rune.glyph },
    speak: exampleWordFor(rune.glyph)?.hanzi || null,
    hint: `The rune is ${rune.glyph}, on the ${keyName(rune.key)} key.`,
    parMs: PAR_MS.sound,
  };
}

function romanChallenge(runeId) {
  const rune = runeById(runeId);
  if (!rune.glyph) return keyChallenge(runeId);
  const accepted = new Set([rune.pinyin.toLowerCase()]);
  if (rune.standalone) accepted.add(rune.standalone.toLowerCase());
  if (rune.pinyin === 'ü') { accepted.add('v'); accepted.add('u'); accepted.add('yu'); }
  if (rune.pinyin === 'ê') accepted.add('e');
  // Two romanizations use letters an English keyboard cannot produce. Show a
  // spelling the player can actually type, and accept both.
  const display = rune.pinyin === 'ü' ? 'ü (type v or yu)'
    : rune.pinyin === 'ê' ? 'ê (type e)'
      : rune.pinyin;
  const typable = [...accepted].find((a) => /^[a-z]+$/.test(a)) || rune.pinyin;
  return {
    kind: 'roman',
    runeIds: [runeId],
    input: 'letters',
    prompt: {
      glyph: rune.glyph,
      instruction: 'Spell this rune\'s sound in letters, then press Enter.',
      caption: rune.sound,
    },
    answer: { letters: rune.pinyin, display, typable, accepted: [...accepted] },
    speak: exampleWordFor(rune.glyph)?.hanzi || null,
    hint: `"${rune.sound}"`,
    parMs: PAR_MS.roman,
  };
}

function toneChallenge(entry, base, pinyin) {
  const tone = TONE_BY_NUMBER.get(entry.tone);
  return {
    kind: 'tone',
    runeIds: [`tone${entry.tone}`],
    input: 'key',
    prompt: {
      hanzi: entry.hanzi,
      pinyin: entry.pinyin,
      gloss: entry.gloss,
      zhuyin: base,
      instruction: 'Which tone is this? Press its key.',
      caption: `${base} + ? = ${entry.hanzi}`,
    },
    answer: { keys: [tone.key], tone: entry.tone },
    speak: entry.hanzi,
    hint: `${tone.name} -- ${tone.hint}`,
    parMs: PAR_MS.tone,
  };
}

function composeChallenge(word, kind = 'compose') {
  return {
    kind,
    runeIds: wordRunes(word),
    input: 'compose',
    prompt: {
      hanzi: word.hanzi,
      pinyin: word.pinyin,
      gloss: word.gloss,
      instruction: kind === 'phrase'
        ? 'Type the whole sentence, tone after every syllable.'
        : 'Type it in zhuyin. Tone key after each syllable.',
    },
    answer: { target: word.syllables.map(([p, t]) => [p, t]), keys: wordKeys(word) },
    speak: word.hanzi,
    hint: wordDisplay(word),
    parMs: kind === 'phrase' ? PAR_MS.phrase : PAR_MS.compose + word.syllables.length * 1500,
  };
}

// --- the generator --------------------------------------------------------

/**
 * @param {string} kind        one of CHALLENGE_KINDS
 * @param {object} ctx
 * @param {string[]} ctx.pool  rune ids this challenge may draw from
 * @param {object} ctx.records SRS records, for weakness weighting
 * @param {object} ctx.rng     seeded RNG
 * @param {string[]} ctx.unlocked all rune ids the player knows (for words)
 * @param {number} ctx.maxZone
 */
export function generate(kind, ctx) {
  const { pool = [], records = {}, rng, unlocked = pool, maxZone = 10 } = ctx;

  switch (kind) {
    case 'key':
      return keyChallenge(pickRune(pool, records, rng));

    case 'sound':
      return soundChallenge(pickRune(pool.filter(isSymbolId).length ? pool.filter(isSymbolId) : pool, records, rng));

    case 'roman':
      return romanChallenge(pickRune(pool.filter(isSymbolId).length ? pool.filter(isSymbolId) : pool, records, rng));

    case 'tone': {
      // A pool of tone ids pins the drill to those tones -- that is how a
      // village shrine asks about its own tone and nothing else.
      const wanted = pool.map((id) => /^tone([1-5])$/.exec(id)).filter(Boolean).map((m) => Number(m[1]));
      const usable = TONE_SETS.filter((set) =>
        [...set.base].every((g) => unlocked.includes(g))
        && (!wanted.length || set.entries.some((e) => wanted.includes(e.tone))));
      const set = usable.length ? rng.pick(usable) : TONE_SETS[0];
      let entries = set.entries.filter((e) => unlocked.includes(`tone${e.tone}`));
      if (wanted.length) {
        const pinned = set.entries.filter((e) => wanted.includes(e.tone));
        if (pinned.length) entries = pinned;
      }
      const entry = rng.pick(entries.length ? entries : set.entries);
      return toneChallenge(entry, set.base, set.pinyin);
    }

    case 'compose': {
      const candidates = wordsFor(unlocked, { maxZone, maxSyllables: 2 });
      if (!candidates.length) return keyChallenge(pickRune(pool, records, rng));
      const weighted = weightWordsByWeakness(candidates, records, rng);
      return composeChallenge(weighted);
    }

    case 'phrase': {
      const candidates = phrasesFor(unlocked);
      if (!candidates.length) {
        const fallback = wordsFor(unlocked, { maxZone, minSyllables: 2, maxSyllables: 3 });
        if (!fallback.length) return keyChallenge(pickRune(pool, records, rng));
        return composeChallenge(rng.pick(fallback), 'phrase');
      }
      return composeChallenge(rng.pick(candidates), 'phrase');
    }

    default:
      return keyChallenge(pickRune(pool, records, rng));
  }
}

function isSymbolId(id) { return BY_GLYPH.has(id); }

/** Prefer words containing the player's weakest runes. */
function weightWordsByWeakness(words, records, rng) {
  const scored = words.map((w) => {
    const runes = wordRunes(w);
    const weakest = Math.min(...runes.map((r) => strengthOf(records[r])));
    return { w, weight: 0.2 + Math.pow(1 - weakest, 2) * 1.8 };
  });
  const total = scored.reduce((a, b) => a + b.weight, 0);
  let roll = rng.next() * total;
  for (const s of scored) {
    roll -= s.weight;
    if (roll <= 0) return s.w;
  }
  return scored[scored.length - 1].w;
}

// --- grading --------------------------------------------------------------

/**
 * Grade a response.
 * @param {object} challenge
 * @param {{key?:string, letters?:string, pairs?:Array}} response
 * @returns {{correct:boolean, expected:string, got:string}}
 */
export function grade(challenge, response) {
  switch (challenge.input) {
    case 'key': {
      const want = challenge.answer.keys[0];
      const got = response.key;
      return { correct: got === want, expected: keyName(want), got: got ? keyName(got) : '-' };
    }
    case 'letters': {
      const typed = (response.letters || '').trim().toLowerCase();
      const accepted = challenge.answer.accepted || [challenge.answer.letters];
      return {
        correct: accepted.includes(typed),
        expected: challenge.answer.display || challenge.answer.letters,
        got: typed || '-',
      };
    }
    case 'compose': {
      const pairs = response.pairs || [];
      const target = challenge.answer.target;
      const correct = pairs.length === target.length
        && pairs.every(([p, t], i) => p === target[i][0] && t === target[i][1]);
      return {
        correct,
        expected: target.map(syllableDisplay).join(' '),
        got: pairs.length ? pairs.map(syllableDisplay).join(' ') : '-',
      };
    }
    default:
      return { correct: false, expected: '?', got: '?' };
  }
}

/** Readable name for a key, for hints and feedback. */
export function keyName(key) {
  if (key === ' ') return 'Space';
  if (key === '-') return 'minus';
  if (key === ';') return 'semicolon';
  if (key === ',') return 'comma';
  if (key === '.') return 'period';
  if (key === '/') return 'slash';
  return key.toUpperCase();
}

/**
 * Which keys to highlight, given the player's hint setting.
 *
 *   always -- show the answer
 *   auto   -- show it only for runes the player is still weak on
 *   never  -- show nothing
 *
 * Battles, gates and Dojo drills all call this, so "auto" means the same
 * thing everywhere instead of three subtly different things.
 */
export function hintKeys(challenge, composer, settings, records = {}) {
  if (!challenge || settings.hints === 'never') return [];
  if (settings.hints === 'always') return expectedKeys(challenge, composer);
  const weak = (challenge.runeIds || []).some((id) => {
    const rec = records[id];
    return !rec || !rec.seen || rec.box < 2;
  });
  return weak ? expectedKeys(challenge, composer) : [];
}

/** What the player is expected to press next, for keyboard highlighting. */
export function expectedKeys(challenge, composer = null) {
  if (challenge.input === 'key') return challenge.answer.keys;
  if (challenge.input === 'compose' && composer) {
    const pairs = composer.toPairs();
    const target = challenge.answer.target;
    const idx = pairs.length;
    if (idx >= target.length) return [];
    const [parts, tone] = target[idx];
    const buf = composer.buffer;
    const typed = [buf.initial, buf.medial, buf.final].filter(Boolean).join('');
    if (typed.length >= parts.length) {
      return [{ 1: ' ', 2: '6', 3: '3', 4: '4', 5: '7' }[tone]];
    }
    const nextGlyph = parts[typed.length];
    const sym = BY_GLYPH.get(nextGlyph);
    return sym ? [sym.key] : [];
  }
  return [];
}
