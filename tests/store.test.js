import test from 'node:test';
import assert from 'node:assert/strict';

// A tiny localStorage so the store can be exercised outside a browser.
class MemoryStorage {
  constructor() { this.map = new Map(); }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
  setItem(k, v) { this.map.set(k, String(v)); }
  removeItem(k) { this.map.delete(k); }
  clear() { this.map.clear(); }
}
globalThis.localStorage = new MemoryStorage();

const store = await import('../src/core/store.js');

test('a fresh save has a whole player and no progress', () => {
  const s = store.freshState(1000);
  assert.equal(s.version, store.SAVE_VERSION);
  assert.equal(s.player.hp, s.player.maxHp);
  assert.equal(s.progress.currentZone, 1);
  assert.deepEqual(s.progress.clearedZones, []);
  assert.deepEqual(s.progress.runes, {});
  assert.equal(s.settings.hints, 'auto');
});

test('update persists and load reads it back', () => {
  store.resetSave();
  store.update((s) => { s.player.xp = 123; s.progress.runes['ㄅ'] = { seen: 1, correct: 1, streak: 1, best: 1, box: 1, due: 0, avgMs: 900, strength: .3 }; });
  store.save();
  const reloaded = store.load();
  assert.equal(reloaded.player.xp, 123);
  assert.ok(reloaded.progress.runes['ㄅ']);
});

test('a save from an unknown version is discarded, not crashed on', () => {
  localStorage.setItem(store.SAVE_KEY, JSON.stringify({ version: 999, player: { xp: 5 } }));
  const s = store.load();
  assert.equal(s.version, store.SAVE_VERSION);
  assert.equal(s.player.xp, 0);
});

test('corrupt JSON falls back to a fresh save', () => {
  localStorage.setItem(store.SAVE_KEY, '{not json');
  const s = store.load();
  assert.equal(s.player.level, 1);
});

test('a save missing newer fields is filled in from defaults', () => {
  const partial = store.freshState();
  delete partial.settings.timers;
  delete partial.stats.bestCombo;
  localStorage.setItem(store.SAVE_KEY, JSON.stringify(partial));
  const s = store.load();
  assert.equal(s.settings.timers, true);
  assert.equal(s.stats.bestCombo, 0);
});

test('export and import round-trip', () => {
  store.resetSave();
  store.update((s) => { s.player.level = 7; });
  const json = store.exportSave();
  store.resetSave();
  assert.equal(store.getState().player.level, 1);
  assert.equal(store.importSave(json), true);
  assert.equal(store.getState().player.level, 7);
  assert.equal(store.importSave('garbage'), false);
});

test('zoneState creates a record on first ask and keeps it after', () => {
  store.resetSave();
  const zs = store.zoneState(3);
  assert.deepEqual(zs.taken, []);
  zs.taken.push('A');
  assert.deepEqual(store.zoneState(3).taken, ['A']);
});

test('xp curve rises and never stalls', () => {
  let prev = 0;
  for (let level = 1; level <= 20; level++) {
    const need = store.xpForLevel(level);
    assert.ok(need > prev, `level ${level} needs ${need}, previous ${prev}`);
    prev = need;
  }
});

test('the store survives having no storage at all', () => {
  const saved = globalThis.localStorage;
  globalThis.localStorage = undefined;
  assert.doesNotThrow(() => { store.load(); store.update((s) => { s.player.xp += 1; }); store.save(); });
  globalThis.localStorage = saved;
});
