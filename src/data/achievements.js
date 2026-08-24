/**
 * Achievements: titles the player earns, checked against the save.
 *
 * Each one is a pure predicate over state, evaluated whenever the save
 * changes, so nothing has to remember to award anything. Keep them about
 * *learning* rather than grinding -- "answered 1000 questions" is a treadmill,
 * "recovered every initial" is a milestone.
 */

import { SYMBOLS, TONES } from './zhuyin.js';
import { isMastered } from '../core/srs.js';
import { ZONES } from './worlds.js';

const initials = SYMBOLS.filter((s) => s.cls === 'initial').map((s) => s.glyph);
const medials = SYMBOLS.filter((s) => s.cls === 'medial').map((s) => s.glyph);
const finals = SYMBOLS.filter((s) => s.cls === 'final').map((s) => s.glyph);
const allRunes = [...SYMBOLS.map((s) => s.glyph), ...TONES.map((t) => `tone${t.number}`)];

const has = (state, ids) => ids.every((id) => state.progress.runes[id]);
const mastered = (state, ids) => ids.every((id) => isMastered(state.progress.runes[id]));

export const ACHIEVEMENTS = [
  { id: 'firstRune', name: 'First Light', hanzi: '初光',
    blurb: 'Recover your first rune.',
    test: (s) => Object.keys(s.progress.runes).length >= 1 },

  { id: 'labials', name: 'Four Lips', hanzi: '四唇',
    blurb: 'Learn ㄅ ㄆ ㄇ ㄈ — the column that names the whole alphabet.',
    test: (s) => has(s, ['ㄅ', 'ㄆ', 'ㄇ', 'ㄈ']) },

  { id: 'firstBlood', name: 'Brush Drawn', hanzi: '執筆',
    blurb: 'Win your first battle.',
    test: (s) => s.stats.battlesWon >= 1 },

  { id: 'firstZone', name: 'The Harbor Speaks', hanzi: '港語',
    blurb: 'Clear a zone.',
    test: (s) => s.progress.clearedZones.length >= 1 },

  { id: 'allInitials', name: 'Twenty-One Mouths', hanzi: '廿一聲',
    blurb: 'Recover every initial.',
    test: (s) => has(s, initials) },

  { id: 'allMedials', name: 'The Three Middles', hanzi: '三介',
    blurb: 'Recover ㄧ ㄨ ㄩ.',
    test: (s) => has(s, medials) },

  { id: 'allFinals', name: 'Every Ending', hanzi: '諸韻',
    blurb: 'Recover every final.',
    test: (s) => has(s, finals) },

  { id: 'allTones', name: 'Five Roofs', hanzi: '五聲',
    blurb: 'Recover all five tones.',
    test: (s) => has(s, TONES.map((t) => `tone${t.number}`)) },

  { id: 'allRunes', name: 'The Whole Script', hanzi: '全字',
    blurb: 'Recover all thirty-seven runes and all five tones.',
    test: (s) => has(s, allRunes) },

  { id: 'combo10', name: 'Unbroken', hanzi: '不斷',
    blurb: 'Land a ten-hit combo.',
    test: (s) => s.stats.bestCombo >= 10 },

  { id: 'fast', name: 'Fasthand', hanzi: '快手',
    blurb: 'Answer something correctly in under half a second.',
    test: (s) => s.stats.fastestMs > 0 && s.stats.fastestMs < 500 },

  { id: 'accurate', name: 'Steady Hand', hanzi: '穩手',
    blurb: 'Hold 90% accuracy over at least 200 answers.',
    test: (s) => s.stats.answers >= 200 && s.stats.correct / s.stats.answers >= 0.9 },

  { id: 'speed40', name: 'Forty in a Minute', hanzi: '一分四十',
    blurb: 'Score 40 in the Speed Drill.',
    test: (s) => (s.stats.drillBest.speed || 0) >= 40 },

  { id: 'masterInitials', name: 'Tongue Trained', hanzi: '舌成',
    blurb: 'Master every initial — not just met, mastered.',
    test: (s) => mastered(s, initials) },

  { id: 'masterAll', name: 'Keeper of the Lexicon', hanzi: '典守',
    blurb: 'Master all forty-two runes.',
    test: (s) => mastered(s, allRunes) },

  { id: 'finished', name: 'The Hush Ends', hanzi: '無聲終',
    blurb: 'Clear every zone.',
    test: (s) => s.progress.clearedZones.length >= ZONES.length },

  { id: 'noHints', name: 'Blind Typist', hanzi: '盲打',
    blurb: 'Clear a zone with keyboard hints turned off.',
    test: (s) => s.settings.hints === 'never' && s.progress.clearedZones.length >= 1 },

  { id: 'ngPlus', name: 'Second Reading', hanzi: '再讀',
    blurb: 'Start the islands over with the training wheels off.',
    test: (s) => !!s.progress.newGamePlus },
];

export const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

/** Ids the save qualifies for right now. */
export function earnedIds(state) {
  return ACHIEVEMENTS.filter((a) => {
    try { return a.test(state); } catch { return false; }
  }).map((a) => a.id);
}

/** Ids newly earned since `known`. */
export function newlyEarned(state, known = []) {
  const have = new Set(known);
  return earnedIds(state).filter((id) => !have.has(id));
}
