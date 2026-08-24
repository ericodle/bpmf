/**
 * Developer hooks, enabled only with `?debug=1` in the URL.
 *
 * This exists so the browser smoke test (and you, at 2am) can drive the game
 * from the console instead of mashing arrow keys: teleport next to a foe,
 * jump to zone 9, ask what key the current challenge wants. Nothing here is
 * loaded into the normal game loop, and no game code may depend on it.
 *
 *   BPMF.state()              the whole save
 *   BPMF.zone(7)              load a zone directly
 *   BPMF.teleport(x, y)       move the player, in tile coordinates
 *   BPMF.entities()           what is on the current map
 *   BPMF.walkTo('foe')        step next to the first entity of a kind
 *   BPMF.expected()           the key(s) the active challenge is waiting for
 *   BPMF.learnAll()           grant every rune, for testing late-game content
 *   BPMF.battle()             the fight on screen
 *   BPMF.fillVoice()          fill the Voice meter so a Rune Call is ready
 */

import { bus } from './events.js';
import { getState, update, save } from './store.js';
import { ALL_RUNE_IDS } from '../data/zhuyin.js';
import { emptyRecord } from './srs.js';
import { modalDepth, dismissAllModals } from '../ui/dom.js';

let lastAsked = null;
let liveBattle = null;
bus.on('challenge:asked', (payload) => { lastAsked = payload; });
bus.on('battle:started', (battle) => { liveBattle = battle; });
bus.on('battle:ended', () => { liveBattle = null; });

export function debugEnabled() {
  try {
    return new URLSearchParams(location.search).has('debug');
  } catch {
    return false;
  }
}

export function installDebugApi({ getWorld, enterZone }) {
  if (!debugEnabled()) return;

  const api = {
    bus,
    state: () => getState(),
    save,
    world: () => getWorld(),
    // Deliberately does not return the promise: enterZone waits on cutscene
    // dialogs, and a caller that awaits it (page.evaluate does) would deadlock
    // itself waiting for a keypress it can no longer send.
    zone: (id) => { enterZone(id); return true; },

    entities() {
      const w = getWorld();
      return w ? w.map.entities.filter((e) => !e.removed)
        .map(({ kind, marker, x, y, glyph, rune, foe, boss, item }) => ({ kind, marker, x, y, glyph, rune, foe, boss, item })) : [];
    },

    player() {
      const w = getWorld();
      return w ? { x: w.player.tx, y: w.player.ty, dir: w.player.dir } : null;
    },

    teleport(x, y) {
      const w = getWorld();
      if (!w) return false;
      w.player.tx = x; w.player.ty = y;
      w.player.px = x * 16; w.player.py = y * 16;
      w.player.moving = false;
      return true;
    },

    /** Stand on the tile above the first entity matching `kind`, facing it. */
    walkTo(kind) {
      const w = getWorld();
      if (!w) return null;
      const target = kind === 'foe'
        ? w.foes.find((f) => !f.entity.removed)
        : w.map.entities.find((e) => e.kind === kind && !e.removed);
      if (!target) return null;
      const tx = target.tx ?? target.x;
      const ty = target.ty ?? target.y;
      for (const [dx, dy, dir] of [[0, -1, 'down'], [0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left']]) {
        const nx = tx + dx;
        const ny = ty + dy;
        if (nx < 0 || ny < 0 || nx >= w.map.width || ny >= w.map.height) continue;
        if (w.map.terrain[ny][nx] === '#') continue;
        api.teleport(nx, ny);
        w.player.dir = dir;
        return { x: nx, y: ny, dir, target: { x: tx, y: ty } };
      }
      return null;
    },

    /** Keys the active challenge is waiting for, right now. */
    expected: () => (lastAsked ? lastAsked.expected() : []),
    challenge: () => (lastAsked ? lastAsked.challenge : null),

    /**
     * The complete answer to the active challenge, in a form a driver can
     * send: keys to press, or letters to type and submit.
     */
    solution() {
      const c = lastAsked?.challenge;
      if (!c) return null;
      if (c.input === 'letters') {
        return { input: 'letters', letters: c.answer.typable || c.answer.letters };
      }
      return { input: c.input, keys: lastAsked.expected() };
    },

    learnAll() {
      update((s) => {
        for (const id of ALL_RUNE_IDS) {
          if (!s.progress.runes[id]) s.progress.runes[id] = emptyRecord();
        }
      });
      return ALL_RUNE_IDS.length;
    },

    modals: () => modalDepth(),

    /** The fight currently on screen, if any. */
    battle: () => liveBattle,
    /** Fill the Voice meter, to test Rune Calls without grinding for them. */
    fillVoice() {
      if (!liveBattle) return false;
      liveBattle.voice = 100;
      liveBattle.renderBars();
      return true;
    },
    dismissModals: () => { dismissAllModals(); return true; },

    /** Mark the current zone's gate open and its boss down, for testing endings. */
    clearZone() {
      const w = getWorld();
      if (!w) return false;
      w.gateOpen = true;
      w.bossDefeated = true;
      for (const e of w.map.entities) if (e.kind === 'boss' || e.kind === 'gate') e.removed = true;
      update((s) => {
        const zs = s.progress.zones[w.zone.id];
        if (zs) { zs.gateOpen = true; zs.bossDefeated = true; }
        if (!s.progress.clearedZones.includes(w.zone.id)) s.progress.clearedZones.push(w.zone.id);
      });
      return true;
    },

    heal() { update((s) => { s.player.hp = s.player.maxHp; }); },
    godMode() { update((s) => { s.player.maxHp = 99; s.player.hp = 99; s.player.atk = 99; s.player.ink = 99; }); },
  };

  window.BPMF = api;
  console.info('[bpmf] debug API installed as window.BPMF');
  return api;
}
