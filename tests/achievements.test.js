import test from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID, earnedIds, newlyEarned } from '../src/data/achievements.js';
import { SYMBOLS, TONES } from '../src/data/zhuyin.js';
import { ZONES } from '../src/data/worlds.js';
import { grade, emptyRecord } from '../src/core/srs.js';

function blankState() {
  return {
    player: { level: 1, xp: 0, hp: 5, maxHp: 5, atk: 1, ink: 1, items: {} },
    progress: { currentZone: 1, furthestZone: 1, clearedZones: [], seenCutscenes: [], runes: {}, zones: {}, achievements: [], newGamePlus: false },
    stats: { answers: 0, correct: 0, bestCombo: 0, fastestMs: 0, battlesWon: 0, deaths: 0, drillBest: {} },
    settings: { hints: 'auto' },
  };
}

function learn(state, ids, { master = false } = {}) {
  for (const id of ids) {
    let rec = emptyRecord();
    if (master) for (let i = 0; i < 4; i++) rec = grade(rec, { correct: true, ms: 700 });
    state.progress.runes[id] = rec;
  }
  return state;
}

test('achievement ids are unique and every one is complete', () => {
  const ids = ACHIEVEMENTS.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const a of ACHIEVEMENTS) {
    assert.ok(a.name && a.hanzi && a.blurb, `${a.id} is incomplete`);
    assert.equal(typeof a.test, 'function', `${a.id} has no test`);
    assert.equal(ACHIEVEMENT_BY_ID.get(a.id), a);
  }
});

test('a blank save earns nothing', () => {
  assert.deepEqual(earnedIds(blankState()), []);
});

test('the first rune earns the first title', () => {
  const s = learn(blankState(), ['ㄅ']);
  assert.deepEqual(earnedIds(s), ['firstRune']);
});

test('learning a whole class earns that class', () => {
  const s = learn(blankState(), SYMBOLS.filter((x) => x.cls === 'initial').map((x) => x.glyph));
  const ids = earnedIds(s);
  assert.ok(ids.includes('allInitials'));
  assert.ok(ids.includes('labials'));
  assert.ok(!ids.includes('allFinals'));
  assert.ok(!ids.includes('masterInitials'), 'met is not the same as mastered');
});

test('mastery is a higher bar than acquaintance', () => {
  const initials = SYMBOLS.filter((x) => x.cls === 'initial').map((x) => x.glyph);
  const s = learn(blankState(), initials, { master: true });
  assert.ok(earnedIds(s).includes('masterInitials'));
});

test('clearing every zone earns the ending title', () => {
  const s = blankState();
  s.progress.clearedZones = ZONES.map((z) => z.id);
  const ids = earnedIds(s);
  assert.ok(ids.includes('finished'));
  assert.ok(ids.includes('firstZone'));
});

test('accuracy title needs volume as well as accuracy', () => {
  const s = blankState();
  s.stats = { ...s.stats, answers: 50, correct: 50 };
  assert.ok(!earnedIds(s).includes('accurate'), '50 answers is not a track record');
  s.stats = { ...s.stats, answers: 200, correct: 185 };
  assert.ok(earnedIds(s).includes('accurate'));
});

test('newlyEarned only reports what is not already known', () => {
  const s = learn(blankState(), ['ㄅ']);
  assert.deepEqual(newlyEarned(s, []), ['firstRune']);
  assert.deepEqual(newlyEarned(s, ['firstRune']), []);
});

test('a predicate that throws cannot break the whole check', () => {
  const broken = { id: 'boom', name: 'x', hanzi: 'x', blurb: 'x', test: () => { throw new Error('nope'); } };
  ACHIEVEMENTS.push(broken);
  try {
    assert.doesNotThrow(() => earnedIds(blankState()));
    assert.ok(!earnedIds(blankState()).includes('boom'));
  } finally {
    ACHIEVEMENTS.pop();
  }
});

test('all five tone runes earn the tone title', () => {
  const s = learn(blankState(), TONES.map((t) => `tone${t.number}`));
  assert.ok(earnedIds(s).includes('allTones'));
});
