import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS, PHRASES, TONE_SETS, TONE_ZONE, wordZone, wordRunes, wordKeys, wordDisplay, syllableDisplay, wordsUpToZone, exampleWordFor } from '../src/data/vocabulary.js';
import { BY_GLYPH, BY_KEY, ALL_RUNE_IDS } from '../src/data/zhuyin.js';

const ALL = [...WORDS, ...PHRASES];

test('the word list is big enough to be a curriculum', () => {
  assert.ok(WORDS.length >= 120, `only ${WORDS.length} words`);
  assert.ok(PHRASES.length >= 6);
});

test('every entry is structurally sound', () => {
  for (const w of ALL) {
    assert.ok(w.hanzi, 'hanzi');
    assert.ok(w.pinyin, `${w.hanzi} pinyin`);
    assert.ok(w.gloss, `${w.hanzi} gloss`);
    assert.ok(Array.isArray(w.syllables) && w.syllables.length, `${w.hanzi} syllables`);
    assert.equal([...w.hanzi].length, w.syllables.length,
      `${w.hanzi}: ${[...w.hanzi].length} characters but ${w.syllables.length} syllables`);
  }
});

test('every zhuyin glyph used is a real symbol and every tone is 1-5', () => {
  for (const w of ALL) {
    for (const [zhuyin, tone] of w.syllables) {
      assert.ok(zhuyin.length >= 1 && zhuyin.length <= 3, `${w.hanzi}: "${zhuyin}" is ${zhuyin.length} runes`);
      for (const g of zhuyin) assert.ok(BY_GLYPH.has(g), `${w.hanzi}: unknown glyph ${g}`);
      assert.ok(tone >= 1 && tone <= 5, `${w.hanzi}: tone ${tone}`);
    }
  }
});

test('syllables obey zhuyin structure: at most one of each slot, in order', () => {
  for (const w of ALL) {
    for (const [zhuyin] of w.syllables) {
      const classes = [...zhuyin].map((g) => BY_GLYPH.get(g).cls);
      const order = { initial: 0, medial: 1, final: 2 };
      const ranks = classes.map((c) => order[c]);
      assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b),
        `${w.hanzi}: "${zhuyin}" is out of initial/medial/final order`);
      assert.equal(new Set(classes).size, classes.length,
        `${w.hanzi}: "${zhuyin}" repeats a slot`);
    }
  }
});

test('ㄐㄑㄒ are always followed by ㄧ or ㄩ', () => {
  for (const w of ALL) {
    for (const [zhuyin] of w.syllables) {
      if (!'ㄐㄑㄒ'.includes(zhuyin[0])) continue;
      assert.ok(['ㄧ', 'ㄩ'].includes(zhuyin[1]),
        `${w.hanzi}: "${zhuyin}" -- ${zhuyin[0]} must take ㄧ or ㄩ`);
    }
  }
});

test('wordKeys produces keys that all exist on the board', () => {
  const toneKeys = new Set([' ', '6', '3', '4', '7']);
  for (const w of ALL) {
    const keys = wordKeys(w);
    for (const k of keys) {
      assert.ok(BY_KEY.has(k) || toneKeys.has(k), `${w.hanzi}: key "${k}"`);
    }
    // one key per rune plus one tone key per syllable
    const runeCount = w.syllables.reduce((n, [z]) => n + z.length, 0);
    assert.equal(keys.length, runeCount + w.syllables.length);
  }
});

test('zones are computed, monotonic, and cover the whole game', () => {
  for (const w of WORDS) {
    const z = wordZone(w);
    assert.ok(z >= 1 && z <= 10, `${w.hanzi} zone ${z}`);
  }
  // Every zone from 1 to 8 should have something playable.
  for (let z = 1; z <= 8; z++) {
    assert.ok(wordsUpToZone(z).length > 0, `no words available by zone ${z}`);
  }
  assert.ok(wordsUpToZone(1).length >= 5, 'zone 1 needs enough words to drill');
  assert.ok(wordsUpToZone(8).length === WORDS.length, 'everything is playable by zone 8');
});

test('display strings put the tone mark where Taiwanese writing puts it', () => {
  assert.equal(syllableDisplay(['ㄇㄚ', 1]), 'ㄇㄚ');
  assert.equal(syllableDisplay(['ㄇㄚ', 4]), 'ㄇㄚˋ');
  assert.equal(syllableDisplay(['ㄇㄚ', 5]), '˙ㄇㄚ');
  const mama = WORDS.find((w) => w.hanzi === '媽媽');
  assert.equal(wordDisplay(mama), 'ㄇㄚ ˙ㄇㄚ');
});

test('tone sets are minimal pairs on one syllable', () => {
  for (const set of TONE_SETS) {
    for (const g of set.base) assert.ok(BY_GLYPH.has(g), `${set.base}: bad glyph ${g}`);
    const tones = set.entries.map((e) => e.tone);
    assert.equal(new Set(tones).size, tones.length, `${set.base} repeats a tone`);
    for (const e of set.entries) {
      assert.ok(e.hanzi && e.pinyin && e.gloss, `${set.base}/${e.tone} incomplete`);
    }
  }
  assert.ok(TONE_SETS.some((s) => s.entries.length === 5), 'need at least one full five-tone set');
});

test('every tone is introduced somewhere', () => {
  assert.deepEqual(Object.keys(TONE_ZONE).sort(), ['1', '2', '3', '4', '5']);
});

test('wordRunes lists tones as well as symbols', () => {
  const ba = WORDS.find((w) => w.hanzi === '爸');
  assert.deepEqual(wordRunes(ba).sort(), ['tone4', 'ㄅ', 'ㄚ'].sort());
});

test('every rune has a real word to demonstrate it', () => {
  // Speech engines cannot say a bare bopomofo letter, so each rune needs a word.
  for (const id of ALL_RUNE_IDS) {
    const word = exampleWordFor(id);
    assert.ok(word, `${id} has no example word`);
    assert.ok(word.hanzi && word.pinyin && word.gloss, `${id} example is incomplete`);
    if (/^tone([1-5])$/.test(id)) {
      const tone = Number(id.slice(4));
      assert.ok(word.syllables.some(([, t]) => t === tone), `${id} example is not in that tone`);
    } else {
      assert.ok(word.syllables.some(([z]) => z.includes(id)), `${id} example does not contain it`);
    }
  }
});

test('the five tone examples are the canonical ma family', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((t) => exampleWordFor(`tone${t}`).hanzi),
    ['媽', '麻', '馬', '罵', '嗎']);
});

test('example lookups are stable across calls', () => {
  assert.equal(exampleWordFor('ㄅ'), exampleWordFor('ㄅ'));
});
