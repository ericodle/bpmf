import test from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGE_KINDS, generate, grade, expectedKeys, hintKeys, keyName, wordsFor, phrasesFor, pickRune, PAR_MS } from '../src/game/challenges.js';
import { createComposer } from '../src/game/composer.js';
import { makeRng } from '../src/core/rng.js';
import { runesUpTo, ZONES, zoneRuneIds } from '../src/data/worlds.js';
import { BY_KEY, TONE_BY_KEY } from '../src/data/zhuyin.js';

const rng = () => makeRng(20260824);
const ALL = runesUpTo(10);

test('every kind produces a usable challenge with the full rune set', () => {
  for (const kind of CHALLENGE_KINDS) {
    const c = generate(kind, { pool: ALL, unlocked: ALL, records: {}, rng: rng(), maxZone: 10 });
    assert.ok(c.kind, `${kind}: no kind`);
    assert.ok(c.runeIds.length, `${kind}: exercises no runes`);
    assert.ok(c.prompt.instruction, `${kind}: no instruction`);
    assert.ok(c.parMs > 0, `${kind}: no par time`);
    assert.ok(['key', 'letters', 'compose'].includes(c.input), `${kind}: bad input mode`);
  }
});

test('key challenges answer to exactly one real key', () => {
  const r = rng();
  for (let i = 0; i < 60; i++) {
    const c = generate('key', { pool: ALL, unlocked: ALL, records: {}, rng: r });
    assert.equal(c.answer.keys.length, 1);
    const k = c.answer.keys[0];
    assert.ok(BY_KEY.has(k) || TONE_BY_KEY.has(k), `"${k}" is not on the board`);
    assert.equal(grade(c, { key: k }).correct, true);
    assert.equal(grade(c, { key: k === '1' ? '2' : '1' }).correct, false);
  }
});

test('compose challenges can be solved by pressing their own key list', () => {
  const r = rng();
  for (let i = 0; i < 40; i++) {
    const c = generate('compose', { pool: ALL, unlocked: ALL, records: {}, rng: r, maxZone: 10 });
    const composer = createComposer();
    for (const k of c.answer.keys) composer.press(k);
    const result = grade(c, { pairs: composer.toPairs() });
    assert.ok(result.correct, `could not type ${c.prompt.hanzi}: got ${result.got}, wanted ${result.expected}`);
  }
});

test('phrase challenges are likewise self-consistent', () => {
  const r = rng();
  for (let i = 0; i < 15; i++) {
    const c = generate('phrase', { pool: ALL, unlocked: ALL, records: {}, rng: r, maxZone: 10 });
    const composer = createComposer();
    for (const k of c.answer.keys) composer.press(k);
    assert.ok(grade(c, { pairs: composer.toPairs() }).correct, `failed on ${c.prompt.hanzi}`);
  }
});

test('expectedKeys walks a compose challenge one key at a time', () => {
  const c = generate('compose', { pool: ALL, unlocked: ALL, records: {}, rng: rng(), maxZone: 10 });
  const composer = createComposer();
  for (const wanted of c.answer.keys) {
    const next = expectedKeys(c, composer);
    assert.deepEqual(next, [wanted], `expected ${wanted}, was told ${next}`);
    composer.press(wanted);
  }
  assert.deepEqual(expectedKeys(c, composer), [], 'nothing left to press');
});

test('roman challenges accept the alternate spellings a learner would type', () => {
  const r = rng();
  let checked = 0;
  for (let i = 0; i < 200 && checked < 3; i++) {
    const c = generate('roman', { pool: ['ㄩ', 'ㄝ', 'ㄧ'], unlocked: ALL, records: {}, rng: r });
    if (c.input !== 'letters') continue;
    checked += 1;
    assert.ok(grade(c, { letters: c.answer.letters }).correct);
    assert.ok(grade(c, { letters: `  ${c.answer.letters.toUpperCase()} ` }).correct, 'case and space tolerant');
  }
  const yu = generate('roman', { pool: ['ㄩ'], unlocked: ALL, records: {}, rng: r });
  assert.ok(grade(yu, { letters: 'v' }).correct, 'v is how people type ü');
  assert.ok(grade(yu, { letters: 'yu' }).correct);
});

test('challenges never quiz a rune the player has not unlocked', () => {
  for (const zone of ZONES) {
    const unlocked = runesUpTo(zone.id);
    const r = rng();
    for (let i = 0; i < 30; i++) {
      for (const kind of CHALLENGE_KINDS) {
        const c = generate(kind, { pool: unlocked, unlocked, records: {}, rng: r, maxZone: zone.id });
        for (const id of c.runeIds) {
          assert.ok(unlocked.includes(id),
            `zone ${zone.id} ${kind} asked for ${id}, which is not unlocked yet`);
        }
      }
    }
  }
});

test('zone 1 can be played with only what zone 1 teaches', () => {
  const pool = zoneRuneIds(ZONES[0]);
  const r = rng();
  for (let i = 0; i < 20; i++) {
    const c = generate('compose', { pool, unlocked: pool, records: {}, rng: r, maxZone: 1 });
    for (const id of c.runeIds) assert.ok(pool.includes(id), `${id} leaked into zone 1`);
  }
});

test('weak runes are picked more often than strong ones', () => {
  const records = {
    strong: { seen: 20, correct: 20, streak: 20, best: 20, box: 5, due: 0, avgMs: 500, strength: 1 },
    weak: { seen: 20, correct: 4, streak: 0, best: 1, box: 0, due: 0, avgMs: 5000, strength: 0.05 },
  };
  const r = rng();
  let weak = 0;
  for (let i = 0; i < 400; i++) {
    if (pickRune(['strong', 'weak'], records, r) === 'weak') weak += 1;
  }
  assert.ok(weak > 260, `weak rune only came up ${weak}/400 times`);
});

test('wordsFor and phrasesFor respect the unlocked set', () => {
  const early = runesUpTo(2);
  for (const w of wordsFor(early, { maxZone: 2 })) {
    for (const [zhuyin] of w.syllables) {
      for (const g of zhuyin) assert.ok(early.includes(g), `${w.hanzi} uses ${g} too early`);
    }
  }
  assert.equal(phrasesFor(runesUpTo(1)).length, 0, 'no sentences before you have vowels');
  assert.ok(phrasesFor(runesUpTo(10)).length > 0);
});

test('keyName is readable for every punctuation key', () => {
  assert.equal(keyName(' '), 'Space');
  assert.equal(keyName('/'), 'slash');
  assert.equal(keyName('a'), 'A');
});

test('par times get longer as the drill gets harder', () => {
  assert.ok(PAR_MS.key < PAR_MS.roman);
  assert.ok(PAR_MS.roman < PAR_MS.compose);
  assert.ok(PAR_MS.compose < PAR_MS.phrase);
});

test('hintKeys: "always" gives the answer, "never" never does', () => {
  const c = generate('key', { pool: ['ㄅ'], unlocked: ALL, records: {}, rng: rng() });
  assert.deepEqual(hintKeys(c, null, { hints: 'always' }, {}), ['1']);
  assert.deepEqual(hintKeys(c, null, { hints: 'never' }, {}), []);
});

test('hintKeys: "auto" helps on a weak rune and stays quiet on a strong one', () => {
  const c = generate('key', { pool: ['ㄅ'], unlocked: ALL, records: {}, rng: rng() });
  const strong = { 'ㄅ': { seen: 20, correct: 20, streak: 9, best: 9, box: 5, due: 0, avgMs: 600, strength: 1 } };
  const weak = { 'ㄅ': { seen: 3, correct: 1, streak: 0, best: 1, box: 1, due: 0, avgMs: 4000, strength: .1 } };
  assert.deepEqual(hintKeys(c, null, { hints: 'auto' }, weak), ['1']);
  assert.deepEqual(hintKeys(c, null, { hints: 'auto' }, strong), []);
  assert.deepEqual(hintKeys(c, null, { hints: 'auto' }, {}), ['1'], 'a rune never seen counts as weak');
});

test('hintKeys tolerates a missing challenge', () => {
  assert.deepEqual(hintKeys(null, null, { hints: 'always' }, {}), []);
});

test('romanizations that need a special character offer a typable spelling', () => {
  const r = rng();
  const yu = generate('roman', { pool: ['ㄩ'], unlocked: ALL, records: {}, rng: r });
  assert.match(yu.answer.typable, /^[a-z]+$/, 'ü needs an ASCII spelling');
  assert.ok(grade(yu, { letters: yu.answer.typable }).correct);
  assert.match(yu.answer.display, /type/, 'and the feedback should say how');
  const e = generate('roman', { pool: ['ㄝ'], unlocked: ALL, records: {}, rng: r });
  assert.match(e.answer.typable, /^[a-z]+$/);
  assert.ok(grade(e, { letters: e.answer.typable }).correct);
});

test('a wrong spelling reports something the player could have typed', () => {
  const yu = generate('roman', { pool: ['ㄩ'], unlocked: ALL, records: {}, rng: rng() });
  const result = grade(yu, { letters: 'zzz' });
  assert.equal(result.correct, false);
  assert.ok(result.expected.includes('type'), result.expected);
});
