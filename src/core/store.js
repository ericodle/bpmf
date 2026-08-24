/**
 * Save state.
 *
 * One JSON blob in localStorage. Everything the game needs to resume lives
 * here; nothing else is persisted anywhere. Reads go through `state`, writes
 * go through `update()` so that saving and change notification cannot be
 * forgotten.
 *
 * Bump SAVE_VERSION and add a migration when the shape changes.
 */

import { bus } from './events.js';
import { emptyRecord } from './srs.js';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'bpmf-adventure/save/v1';

export const DEFAULT_SETTINGS = {
  music: true,
  sfx: true,
  volume: 0.6,
  speech: true,
  speechRate: 0.85,
  hints: 'auto',        // 'always' | 'auto' | 'never' -- keyboard hint glyphs
  timers: true,         // battle timers; off makes the game untimed
  reducedMotion: false,
  showRomanization: true,
  pixelScale: 'auto',
};

export function freshState(now = Date.now()) {
  return {
    version: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    player: {
      name: 'Apprentice',
      level: 1,
      xp: 0,
      hp: 5,
      maxHp: 5,
      atk: 1,
      ink: 1,
      items: {},
    },
    progress: {
      currentZone: 1,
      furthestZone: 1,
      clearedZones: [],
      seenCutscenes: [],
      runes: {},          // runeId -> srs record
      zones: {},          // zoneId -> { taken: [markerKeys], gateOpen, bossDefeated, visits }
      achievements: [],   // earned achievement ids
      newGamePlus: false, // tighter timers, hints off by default
    },
    stats: {
      answers: 0,
      correct: 0,
      bestCombo: 0,
      fastestMs: 0,
      battlesWon: 0,
      deaths: 0,
      playtimeMs: 0,
      drillBest: {},      // drillId -> best score
      startedAt: now,
    },
    settings: { ...DEFAULT_SETTINGS },
  };
}

/** XP needed to reach the next level, by current level. */
export function xpForLevel(level) {
  return Math.round(80 * Math.pow(1.35, level - 1));
}

let state = freshState();
let dirty = false;
let flushTimer = null;

// --- persistence ----------------------------------------------------------

function storage() {
  try {
    if (typeof localStorage === 'undefined') return null;
    // Safari private mode throws on write, not on access.
    localStorage.setItem('__probe__', '1');
    localStorage.removeItem('__probe__');
    return localStorage;
  } catch {
    return null;
  }
}

function migrate(raw) {
  if (!raw || typeof raw !== 'object') return freshState();
  let s = raw;
  // Future migrations chain here: if (s.version === 1) { ...; s.version = 2; }
  if (s.version !== SAVE_VERSION) return freshState();
  const base = freshState(s.createdAt || Date.now());
  return {
    ...base,
    ...s,
    player: { ...base.player, ...s.player },
    progress: { ...base.progress, ...s.progress },
    stats: { ...base.stats, ...s.stats },
    settings: { ...base.settings, ...s.settings },
  };
}

export function load() {
  const store = storage();
  if (!store) return state;
  try {
    const raw = store.getItem(SAVE_KEY);
    state = raw ? migrate(JSON.parse(raw)) : freshState();
  } catch (err) {
    console.warn('[store] save was unreadable, starting fresh', err);
    state = freshState();
  }
  bus.emit('state:loaded', state);
  return state;
}

export function save() {
  const store = storage();
  if (!store) return false;
  try {
    state.updatedAt = Date.now();
    store.setItem(SAVE_KEY, JSON.stringify(state));
    dirty = false;
    return true;
  } catch (err) {
    console.warn('[store] could not save', err);
    return false;
  }
}

/** Coalesce rapid writes into one save a tick later. */
function scheduleSave() {
  dirty = true;
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    if (dirty) save();
  }, 300);
}

/** Read-only handle. Never mutate this directly outside `update`. */
export function getState() {
  return state;
}

/**
 * Mutate state through a recipe function, then persist and notify.
 * @param {(draft: ReturnType<typeof freshState>) => void} recipe
 */
export function update(recipe) {
  recipe(state);
  scheduleSave();
  bus.emit('state:changed', state);
  return state;
}

export function resetSave() {
  state = freshState();
  save();
  bus.emit('state:changed', state);
  bus.emit('state:reset', state);
  return state;
}

/** Replace the whole save (used by import). Returns false if it looks wrong. */
export function importSave(json) {
  try {
    const parsed = typeof json === 'string' ? JSON.parse(json) : json;
    if (!parsed || parsed.version !== SAVE_VERSION) return false;
    state = migrate(parsed);
    save();
    bus.emit('state:changed', state);
    return true;
  } catch {
    return false;
  }
}

export function exportSave() {
  return JSON.stringify(state, null, 2);
}

// --- convenience accessors used all over the game -------------------------

/**
 * Per-zone bookkeeping: which markers have been taken, whether the gate is
 * open, whether the boss is down. Created lazily the first time a zone loads.
 */
export function zoneState(zoneId) {
  if (!state.progress.zones[zoneId]) {
    state.progress.zones[zoneId] = { taken: [], gateOpen: false, bossDefeated: false, visits: 0 };
  }
  return state.progress.zones[zoneId];
}

export function settings() {
  return state.settings;
}
