import test from 'node:test';
import assert from 'node:assert/strict';
import { createComposer, formatSyllable, matchesTarget, correctPrefix, stillViable } from '../src/game/composer.js';

const type = (composer, keys) => { for (const k of keys) composer.press(k); return composer; };

test('a tone key commits the syllable, like a real IME', () => {
  const c = createComposer();
  type(c, ['a', '8']);                 // ㄇ ㄚ
  assert.equal(c.syllables.length, 0, 'nothing committed before a tone');
  c.press(' ');                        // tone 1
  assert.deepEqual(c.toPairs(), [['ㄇㄚ', 1]]);
  assert.equal(c.buffer.initial, null);
});

test('composes 媽媽 from the exact keys a Taiwanese keyboard would send', () => {
  const c = createComposer();
  type(c, ['a', '8', ' ', 'a', '8', '7']);
  assert.deepEqual(c.toPairs(), [['ㄇㄚ', 1], ['ㄇㄚ', 5]]);
  assert.equal(c.display(), 'ㄇㄚ ˙ㄇㄚ');
});

test('composes a three-part syllable: ㄒㄧㄠˇ', () => {
  const c = createComposer();
  type(c, ['v', 'u', 'l', '3']);
  assert.deepEqual(c.toPairs(), [['ㄒㄧㄠ', 3]]);
  assert.equal(c.display(), 'ㄒㄧㄠˇ');
});

test('typing a second initial replaces the first', () => {
  const c = createComposer();
  type(c, ['a', '1']);
  assert.equal(c.buffer.initial, 'ㄅ');
  assert.equal(c.buffer.medial, null);
});

test('a tone with an empty buffer does nothing', () => {
  const c = createComposer();
  const r = c.press('6');
  assert.equal(r.type, 'noop');
  assert.equal(c.syllables.length, 0);
});

test('backspace peels the buffer, then un-commits a syllable', () => {
  const c = createComposer();
  type(c, ['a', '8', ' ']);
  c.backspace();
  assert.equal(c.syllables.length, 0);
  assert.deepEqual([c.buffer.initial, c.buffer.final], ['ㄇ', 'ㄚ']);
  c.backspace();
  assert.equal(c.buffer.final, null);
  c.backspace();
  assert.equal(c.buffer.initial, null);
  assert.equal(c.backspace().type, 'noop');
});

test('keys that carry no rune are rejected without changing state', () => {
  const c = createComposer();
  const r = c.press('~');
  assert.equal(r.type, 'noop');
  assert.ok(c.isEmpty());
});

test('formatSyllable follows Taiwanese convention for the neutral tone', () => {
  assert.equal(formatSyllable({ parts: 'ㄇㄚ', tone: 1 }), 'ㄇㄚ');
  assert.equal(formatSyllable({ parts: 'ㄇㄚ', tone: 2 }), 'ㄇㄚˊ');
  assert.equal(formatSyllable({ parts: 'ㄇㄚ', tone: 5 }), '˙ㄇㄚ');
});

test('target matching and progressive feedback', () => {
  const target = [['ㄋㄧ', 3], ['ㄏㄠ', 3]];
  const c = createComposer();
  type(c, ['s', 'u', '3']);
  assert.equal(correctPrefix(c.toPairs(), target), 1);
  assert.ok(stillViable(c, target));
  assert.equal(matchesTarget(c.toPairs(), target), false);
  type(c, ['c', 'l', '3']);
  assert.ok(matchesTarget(c.toPairs(), target));
});

test('a wrong first syllable is detected as no longer viable', () => {
  const target = [['ㄋㄧ', 3], ['ㄏㄠ', 3]];
  const c = createComposer();
  type(c, ['s', 'u', '4']);   // wrong tone
  assert.equal(stillViable(c, target), false);
});
