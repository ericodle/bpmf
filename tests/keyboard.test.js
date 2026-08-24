import test from 'node:test';
import assert from 'node:assert/strict';
import { ROWS, ROW_OFFSETS, keyContent, runeIdForKey, normalizeKey, LIVE_KEYS } from '../src/data/keyboard.js';
import { SYMBOLS, TONES } from '../src/data/zhuyin.js';

test('the layout has four rows with the right key counts', () => {
  assert.equal(ROWS.length, 4);
  assert.deepEqual(ROWS.map((r) => r.length), [11, 10, 10, 10]);
  assert.equal(ROW_OFFSETS.length, 4);
});

test('every symbol and every marked tone appears on the board exactly once', () => {
  const keys = ROWS.flat().map(([k]) => k);
  assert.equal(new Set(keys).size, keys.length, 'no duplicate keys');
  for (const s of SYMBOLS) assert.ok(keys.includes(s.key), `${s.glyph} missing from layout`);
  for (const t of TONES) {
    if (t.key === ' ') continue;
    assert.ok(keys.includes(t.key), `tone ${t.number} missing from layout`);
  }
  assert.equal(LIVE_KEYS.length, 41, '37 symbols + 4 tone marks');
});

test('keyContent classifies keys', () => {
  assert.deepEqual(keyContent('1'), { kind: 'symbol', glyph: 'ㄅ', label: 'ㄅ' });
  assert.equal(keyContent('6').kind, 'tone');
  assert.equal(keyContent('6').tone, 2);
  assert.equal(runeIdForKey('a'), 'ㄇ');
  assert.equal(runeIdForKey('3'), 'tone3');
  assert.equal(runeIdForKey('!'), null);
});

test('normalizeKey reads physical position, not the character produced', () => {
  // A Dvorak player pressing the physical Q key reports key "'" but code KeyQ.
  assert.equal(normalizeKey({ code: 'KeyQ', key: "'" }), 'q');
  assert.equal(normalizeKey({ code: 'Digit5', key: '%' }), '5');
  assert.equal(normalizeKey({ code: 'Semicolon', key: ';' }), ';');
  assert.equal(normalizeKey({ code: 'Space', key: ' ' }), ' ');
  assert.equal(normalizeKey({ code: 'Minus', key: '-' }), '-');
  assert.equal(normalizeKey({ code: '', key: 'K' }), 'k', 'falls back to key');
  assert.equal(normalizeKey({ code: 'F5', key: 'F5' }), null);
});
