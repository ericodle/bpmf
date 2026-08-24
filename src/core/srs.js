/**
 * Mastery model.
 *
 * Every rune the player has met carries a record. A Leitner-style `box`
 * (0..5) drives review scheduling; `strength` (0..1) drives the heat map and
 * the "is this zone mastered" check. Both are updated from the same answer, so
 * a rune you keep getting right stops being asked and a rune you fumble comes
 * straight back.
 *
 * Deliberately simple: no half-life curves, no server. It is a game.
 */

export const MAX_BOX = 5;

/** Minutes until a rune in each box is due again. */
const BOX_INTERVAL_MIN = [0, 1, 5, 25, 120, 600];

/** Answers in a row at box >= 3 before a rune counts as mastered. */
export const MASTERY_BOX = 3;

export function emptyRecord() {
  return { seen: 0, correct: 0, streak: 0, best: 0, box: 0, due: 0, avgMs: 0, strength: 0 };
}

/**
 * Fold one answer into a record. Returns a NEW record; never mutates.
 * @param {object} rec
 * @param {{correct:boolean, ms:number, now?:number}} answer
 */
export function grade(rec, { correct, ms, now = Date.now() }) {
  const next = { ...(rec || emptyRecord()) };
  next.seen += 1;
  if (correct) {
    next.correct += 1;
    next.streak += 1;
    next.best = Math.max(next.best, next.streak);
    next.box = Math.min(MAX_BOX, next.box + 1);
  } else {
    next.streak = 0;
    // One mistake costs two boxes: forgetting is faster than learning.
    next.box = Math.max(0, next.box - 2);
  }
  next.avgMs = next.avgMs ? Math.round(next.avgMs * 0.7 + ms * 0.3) : ms;
  next.due = now + BOX_INTERVAL_MIN[next.box] * 60_000;
  next.strength = strengthOf(next);
  return next;
}

/** 0..1 confidence that the player knows this rune right now. */
export function strengthOf(rec) {
  if (!rec || !rec.seen) return 0;
  const accuracy = rec.correct / rec.seen;
  const boxPart = rec.box / MAX_BOX;
  const speedPart = rec.avgMs ? Math.max(0, Math.min(1, (4000 - rec.avgMs) / 3000)) : 0;
  return Math.max(0, Math.min(1, boxPart * 0.55 + accuracy * 0.3 + speedPart * 0.15));
}

export function isMastered(rec) {
  return !!rec && rec.box >= MASTERY_BOX && rec.streak >= 2;
}

/**
 * Order rune ids for review: overdue first, then weakest, then least seen.
 * `records` is a plain object keyed by rune id.
 */
export function reviewQueue(runeIds, records, now = Date.now()) {
  return [...runeIds]
    .map((id) => ({ id, rec: records[id] || emptyRecord() }))
    .sort((a, b) => {
      const aDue = a.rec.due <= now ? 0 : 1;
      const bDue = b.rec.due <= now ? 0 : 1;
      if (aDue !== bDue) return aDue - bDue;
      const ds = strengthOf(a.rec) - strengthOf(b.rec);
      if (Math.abs(ds) > 0.01) return ds;
      return a.rec.seen - b.rec.seen;
    })
    .map((e) => e.id);
}

/** Ids that are due for review right now. */
export function dueNow(runeIds, records, now = Date.now()) {
  return runeIds.filter((id) => {
    const rec = records[id];
    return !rec || rec.seen === 0 || rec.due <= now;
  });
}

/** Aggregate progress across a set of runes: 0..1. */
export function overallStrength(runeIds, records) {
  if (!runeIds.length) return 0;
  const total = runeIds.reduce((sum, id) => sum + strengthOf(records[id]), 0);
  return total / runeIds.length;
}
