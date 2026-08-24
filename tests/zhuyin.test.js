import test from 'node:test';
import assert from 'node:assert/strict';
import { SYMBOLS, TONES, BY_GLYPH, BY_KEY, INITIALS, MEDIALS, FINALS, ALL_RUNE_IDS, runeById, runeKey } from '../src/data/zhuyin.js';

test('there are exactly 37 symbols in the standard classes', () => {
  assert.equal(SYMBOLS.length, 37);
  assert.equal(INITIALS.length, 21);
  assert.equal(MEDIALS.length, 3);
  assert.equal(FINALS.length, 13);
});

test('glyphs and keys are unique', () => {
  assert.equal(new Set(SYMBOLS.map((s) => s.glyph)).size, 37);
  assert.equal(new Set(SYMBOLS.map((s) => s.key)).size, 37);
});

test('every symbol carries the fields the game reads', () => {
  for (const s of SYMBOLS) {
    assert.ok(s.glyph && s.glyph.length === 1, `${s.glyph} glyph`);
    assert.ok(s.key, `${s.glyph} key`);
    assert.ok(s.pinyin, `${s.glyph} pinyin`);
    assert.ok(s.ipa, `${s.glyph} ipa`);
    assert.ok(['initial', 'medial', 'final'].includes(s.cls), `${s.glyph} cls`);
    assert.ok(s.sound && s.sound.length > 3, `${s.glyph} sound`);
    assert.ok(s.origin?.char && s.origin?.reading && s.origin?.meaning, `${s.glyph} origin`);
    assert.ok(s.mnemonic, `${s.glyph} mnemonic`);
    assert.ok(s.zone >= 1 && s.zone <= 10, `${s.glyph} zone`);
  }
});

test('symbol glyphs are all in the Bopomofo Unicode block', () => {
  for (const s of SYMBOLS) {
    const cp = s.glyph.codePointAt(0);
    assert.ok(cp >= 0x3105 && cp <= 0x312f, `${s.glyph} is U+${cp.toString(16)}`);
  }
});

test('the five tones are complete and distinct', () => {
  assert.equal(TONES.length, 5);
  assert.deepEqual(TONES.map((t) => t.number), [1, 2, 3, 4, 5]);
  assert.equal(new Set(TONES.map((t) => t.key)).size, 5);
  assert.equal(TONES[0].key, ' ', 'tone 1 is committed with space');
});

test('lookup tables agree with the source list', () => {
  for (const s of SYMBOLS) {
    assert.equal(BY_GLYPH.get(s.glyph), s);
    assert.equal(BY_KEY.get(s.key), s);
    assert.equal(runeById(s.glyph), s);
    assert.equal(runeKey(s.glyph), s.key);
  }
  assert.equal(ALL_RUNE_IDS.length, 42);
  assert.equal(runeById('tone3').number, 3);
  assert.equal(runeById('nope'), null);
});

test('the four labials really do run down one keyboard column', () => {
  assert.deepEqual(['ㄅ', 'ㄆ', 'ㄇ', 'ㄈ'].map((g) => BY_GLYPH.get(g).key), ['1', 'q', 'a', 'z']);
});
