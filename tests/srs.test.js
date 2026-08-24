import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyRecord, grade, strengthOf, isMastered, reviewQueue, dueNow, overallStrength, MAX_BOX } from '../src/core/srs.js';

test('a new record knows nothing', () => {
  const rec = emptyRecord();
  assert.equal(strengthOf(rec), 0);
  assert.equal(isMastered(rec), false);
});

test('grade never mutates the record it is given', () => {
  const rec = emptyRecord();
  const frozen = JSON.stringify(rec);
  grade(rec, { correct: true, ms: 900 });
  assert.equal(JSON.stringify(rec), frozen);
});

test('right answers climb the boxes, wrong answers cost two', () => {
  let rec = emptyRecord();
  for (let i = 0; i < 5; i++) rec = grade(rec, { correct: true, ms: 800 });
  assert.equal(rec.box, MAX_BOX);
  assert.ok(isMastered(rec));
  rec = grade(rec, { correct: false, ms: 5000 });
  assert.equal(rec.box, MAX_BOX - 2);
  assert.equal(rec.streak, 0);
  assert.equal(isMastered(rec), false, 'one miss breaks mastery');
});

test('a wrong answer at box 0 cannot go negative', () => {
  const rec = grade(emptyRecord(), { correct: false, ms: 4000 });
  assert.equal(rec.box, 0);
});

test('speed matters: two identical accuracies rank by how fast they were', () => {
  let fast = emptyRecord();
  let slow = emptyRecord();
  for (let i = 0; i < 4; i++) {
    fast = grade(fast, { correct: true, ms: 600 });
    slow = grade(slow, { correct: true, ms: 3800 });
  }
  assert.ok(strengthOf(fast) > strengthOf(slow));
});

test('scheduling pushes mastered runes into the future', () => {
  const now = 1_000_000;
  let rec = emptyRecord();
  for (let i = 0; i < 3; i++) rec = grade(rec, { correct: true, ms: 700, now });
  assert.ok(rec.due > now + 20 * 60_000, 'box 3 should be at least 25 minutes out');
});

test('the review queue puts due and weak runes first', () => {
  const now = 2_000_000;
  const records = {
    strong: { seen: 10, correct: 10, streak: 10, best: 10, box: 5, due: now + 600_000, avgMs: 600, strength: 1 },
    weak: { seen: 10, correct: 3, streak: 0, best: 1, box: 0, due: now - 1000, avgMs: 5000, strength: 0.1 },
  };
  const queue = reviewQueue(['strong', 'weak', 'unseen'], records, now);
  assert.equal(queue[queue.length - 1], 'strong');
  assert.ok(queue.slice(0, 2).includes('weak'));
  assert.ok(queue.slice(0, 2).includes('unseen'), 'never-seen runes are always due');
});

test('dueNow includes unseen runes and excludes scheduled ones', () => {
  const now = 3_000_000;
  const records = { seen: { seen: 1, correct: 1, streak: 1, best: 1, box: 4, due: now + 60_000, avgMs: 800, strength: .9 } };
  assert.deepEqual(dueNow(['seen', 'fresh'], records, now), ['fresh']);
});

test('overallStrength averages across a set', () => {
  const records = {
    a: grade(emptyRecord(), { correct: true, ms: 500 }),
    b: emptyRecord(),
  };
  const avg = overallStrength(['a', 'b'], records);
  assert.ok(avg > 0 && avg < strengthOf(records.a));
  assert.equal(overallStrength([], records), 0);
});
