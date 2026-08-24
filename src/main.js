/**
 * Boot and app shell.
 *
 * Owns the two screens (title and game), the HUD, and the transitions between
 * zones. Everything else -- the world, battles, menus -- is mounted into the
 * overlay by the modules that own it.
 */

import { el, clear, modalDepth, dismissAllModals } from './ui/dom.js';
import { bus } from './core/events.js';
import { load, getState, update, freshState, resetSave, xpForLevel } from './core/store.js';
import { attachInput, setMode, bindTouchPad } from './engine/input.js';
import { unlock, initSpeech, playMusic, stopMusic, sfx, setVolume } from './core/audio.js';
import { createScreen, rect, circle, dither, drawText, hasZhuyinFont } from './engine/pixel.js';
import { sprite } from './engine/sprites.js';
import { createLoop } from './engine/loop.js';
import { Overworld } from './game/overworld.js';
import { makeVillageZone } from './game/village.js';
import { renderHearts } from './ui/hud.js';
import { showDialog, showCutscene } from './ui/dialog.js';
import { CUTSCENES, TAGLINES } from './data/story.js';
import { ZONES, ZONE_BY_ID, zoneRuneIds } from './data/worlds.js';
import {
  openPanel, openPauseMenu, openSpellbook, openChart, openStats, openSettings, openWorldMap,
  openCredits, openControls,
} from './ui/menus.js';
import { openDojo } from './ui/dojo.js';
import { toast } from './ui/toast.js';
import { newlyEarned, ACHIEVEMENT_BY_ID } from './data/achievements.js';
import { installDebugApi } from './core/debug.js';

const dom = {};
let world = null;
let titleLoop = null;
/** The zone currently on screen -- a region, or a village inside one. */
let scene = null;

function boot() {
  dom.app = document.getElementById('app');
  dom.title = document.getElementById('title-screen');
  dom.game = document.getElementById('game-screen');
  dom.overlay = document.getElementById('overlay');
  dom.stage = document.getElementById('stage');
  dom.hudZone = document.getElementById('hud-zone');
  dom.hudRunes = document.getElementById('hud-runes');
  dom.hudHearts = document.getElementById('hud-hearts');
  dom.hudLevel = document.getElementById('hud-level');
  dom.hudXp = document.getElementById('hud-xp');
  dom.titleMenu = document.getElementById('title-menu');
  dom.tagline = document.getElementById('title-tagline');
  dom.titleCanvas = document.getElementById('title-canvas');
  dom.touch = document.getElementById('touch-controls');

  load();
  initSpeech();
  setVolume(getState().settings.volume);
  attachInput(window);
  bindTouchPad(dom.touch);

  document.querySelectorAll('[data-menu="pause"]').forEach((b) =>
    b.addEventListener('click', () => openPause()));

  bus.on('input:escape', () => {
    if (dom.game.classList.contains('is-hidden')) return;
    if (modalDepth() > 0) return;      // a menu, dialog or battle owns Escape
    openPause();
  });
  bus.on('input:map', () => { if (!dom.game.classList.contains('is-hidden')) openWorldMap(dom.overlay, { onTravel: travelTo }); });
  bus.on('input:inventory', () => { if (!dom.game.classList.contains('is-hidden')) openSpellbook(dom.overlay); });
  bus.on('state:changed', () => { refreshHud(); checkAchievements(); });

  // The first gesture anywhere unlocks audio; browsers require it.
  const firstGesture = () => { unlock(); setVolume(getState().settings.volume); if (dom.title.classList.contains('is-hidden')) return; playMusic('title'); };
  window.addEventListener('pointerdown', firstGesture, { once: true });
  window.addEventListener('keydown', firstGesture, { once: true });

  installDebugApi({ getWorld: () => world, enterZone });
  showTitle();
}

// --- title ----------------------------------------------------------------

function showTitle() {
  world?.stop();
  world = null;
  scene = null;
  dismissAllModals();
  dom.game.classList.add('is-hidden');
  dom.title.classList.remove('is-hidden');
  setMode('locked');
  stopMusic();
  playMusic('title');

  const state = getState();
  const hasSave = state.progress.clearedZones.length > 0
    || Object.keys(state.progress.runes).length > 0
    || state.progress.furthestZone > 1;

  dom.tagline.textContent = TAGLINES[Math.floor(Math.random() * TAGLINES.length)];
  showFontWarning();

  clear(dom.titleMenu);
  const items = [];
  if (hasSave) {
    items.push(['Continue', `${zoneName(state.progress.currentZone)} · Lv ${state.player.level} · ${Object.keys(state.progress.runes).length}/42 runes`,
      () => enterZone(state.progress.currentZone)]);
  }
  items.push([hasSave ? 'New game' : 'Begin', 'Wash ashore at Bo Harbor', () => confirmNewGame(hasSave)]);
  if (state.progress.clearedZones.length >= ZONES.length && !state.progress.newGamePlus) {
    items.push(['New Game +', 'The same islands, no labels, tighter clocks', () => confirmNewGamePlus()]);
  }
  items.push(['The Dojo', 'Drill what you already know', () => openDojo(dom.overlay)]);
  items.push(['Rune Chart', 'All 37 runes and where they live', () => openChart(dom.overlay)]);
  items.push(['Records', 'Accuracy, speed and weak keys', () => openStats(dom.overlay)]);
  items.push(['Settings', 'Sound, hints, timers, save data', () => openSettings(dom.overlay)]);
  items.push(['Controls', 'Every key the game listens to', () => openControls(dom.overlay)]);
  items.push(['Credits', 'Who is in this and how it was built', () => openCredits(dom.overlay)]);

  items.forEach(([label, hint, action], i) => {
    dom.titleMenu.append(el('button', {
      class: `title-item ${i === 0 ? 'is-primary' : ''}`,
      type: 'button',
      onclick: () => { sfx('select'); action(); },
    }, el('span', { class: 'title-item-label' }, label), el('span', { class: 'title-item-hint' }, hint)));
  });

  startTitleScene();
}

/**
 * Every rune in this game is a CJK character. Without a font that covers them
 * the player sees rows of empty boxes and no explanation, so say so plainly.
 */
function showFontWarning() {
  const existing = document.getElementById('font-warning');
  if (hasZhuyinFont()) { existing?.remove(); return; }
  if (existing) return;
  const note = el('p', { class: 'font-warning', id: 'font-warning' },
    'Your browser has no Chinese font installed, so the runes will show as empty '
    + 'boxes. Installing any CJK font (Noto Sans TC, for example) fixes it — '
    + 'nothing else about the game changes.');
  dom.tagline.after(note);
}

async function confirmNewGame(hasSave) {
  if (hasSave) {
    const ok = await openPanel(dom.overlay, {
      title: 'Start over?',
      body: el('p', {}, 'A new game erases every rune you have recovered and every zone you have cleared.'),
      actions: (close) => [
        el('button', { class: 'btn btn-danger', type: 'button', onclick: () => close(true) }, 'Start over'),
        el('button', { class: 'btn', type: 'button', onclick: () => close(false) }, 'Keep my save'),
      ],
    });
    if (!ok) return;
    resetSave();
  }
  startNewGame();
}

/**
 * New Game+: the islands again with the training wheels off.
 *
 * Records and achievements survive -- they are what you earned. Runes and zones
 * do not, because re-learning them under a tighter clock is the mode.
 */
async function confirmNewGamePlus() {
  const ok = await openPanel(dom.overlay, {
    title: 'New Game +',
    body: el('div', {},
      el('p', {}, 'The same ten islands, with the keyboard unlabelled and every answer '
        + 'window about a fifth shorter.'),
      el('p', { class: 'muted' }, 'Your records and titles are kept. Your runes and cleared '
        + 'zones are not — that is the point.'),
    ),
    actions: (close) => [
      el('button', { class: 'btn btn-primary', type: 'button', onclick: () => close(true) }, 'Begin again'),
      el('button', { class: 'btn', type: 'button', onclick: () => close(false) }, 'Not yet'),
    ],
  });
  if (!ok) return;
  update((s) => {
    const fresh = freshState();
    const keptStats = s.stats;
    const keptAchievements = s.progress.achievements || [];
    s.player = fresh.player;
    s.progress = fresh.progress;
    s.progress.achievements = keptAchievements;
    s.progress.newGamePlus = true;
    s.stats = keptStats;
    s.settings.hints = 'never';
  });
  stopTitleScene();
  dom.title.classList.add('is-hidden');
  dom.game.classList.remove('is-hidden');
  enterZone(1);
}

async function startNewGame() {
  update((s) => {
    const fresh = freshState();
    s.player = fresh.player;
    s.progress = fresh.progress;
    s.stats = { ...fresh.stats, startedAt: Date.now() };
  });
  stopTitleScene();
  dom.title.classList.add('is-hidden');
  dom.game.classList.remove('is-hidden');
  await showCutscene(dom.overlay, CUTSCENES.intro);
  update((s) => { if (!s.progress.seenCutscenes.includes('intro')) s.progress.seenCutscenes.push('intro'); });
  enterZone(1);
}

/**
 * The scene behind the logo: a night sea, a boat that never arrives, gulls,
 * and two figures on the sand watching the runes drift past. Drawn every
 * frame in the same 320x120 back buffer the rest of the game uses.
 */
function startTitleScene() {
  stopTitleScene();
  const screen = createScreen(dom.titleCanvas, 320, 120);
  screen.resize(dom.titleCanvas.parentElement?.clientWidth || 640, 240, 4);
  let frame = 0;
  titleLoop = createLoop({
    update: () => { frame += 1; },
    render: () => {
      const { ctx } = screen;

      // sky
      rect(ctx, 0, 0, 320, 120, '#141122');
      for (let i = 0; i < 44; i++) {
        const x = (i * 37 + 11) % 320;
        const y = (i * 17) % 44;
        if ((i + Math.floor(frame / 30)) % 9 === 0) continue;   // a slow twinkle
        rect(ctx, x, y, 1, 1, i % 5 === 0 ? '#6a5b8c' : '#3f3557');
      }

      // moon
      circle(ctx, 269, 21, 9, '#ded3f2');
      circle(ctx, 272, 18, 2, '#c3b6e0');
      circle(ctx, 266, 24, 3, '#c3b6e0');

      // clouds, drifting at two speeds
      for (const [speed, y, w, color] of [[0.09, 26, 46, '#241f33'], [0.05, 40, 34, '#1d1930']]) {
        for (let i = 0; i < 3; i++) {
          const x = ((frame * speed + i * 130) % (320 + w)) - w;
          rect(ctx, x, y, w, 5, color);
          rect(ctx, x + 8, y - 4, w - 18, 5, color);
        }
      }

      // sea
      rect(ctx, 0, 62, 320, 58, '#2c5f9e');
      for (let y = 62; y < 120; y += 4) {
        const off = Math.round(Math.sin((frame / 24) + y) * 6);
        rect(ctx, 0, y, 320, 1, '#3f7fbf');
        rect(ctx, (off + 40 + 320) % 320, y, 10, 1, '#5aa9e6');
        rect(ctx, (off + 190 + 320) % 320, y + 2, 14, 1, '#5aa9e6');
      }
      // a strip of moonlight, dithered so it lies on the water instead of over it
      for (let y = 62; y < 104; y += 2) {
        const w = 3 + ((y - 62) / 3) * 1.4;
        dither(ctx, 269 - w / 2, y, w, 1, '#a8c8e8');
      }

      // a boat that never quite arrives
      const bx = 40 + ((frame * 0.12) % 250);
      const by = 72 + Math.sin(frame / 26) * 1.5;
      rect(ctx, bx, by + 6, 18, 3, '#5a3722');
      rect(ctx, bx + 2, by + 4, 14, 2, '#8a5a3b');
      rect(ctx, bx + 8, by - 8, 1, 12, '#8a5a3b');
      rect(ctx, bx + 9, by - 7, 6, 8, '#ded3f2');

      // gulls
      for (let i = 0; i < 3; i++) {
        const gx = ((frame * 0.28 + i * 90) % 360) - 20;
        const gy = 30 + i * 7 + Math.sin(frame / 18 + i) * 2;
        const flap = Math.sin(frame / 7 + i) > 0 ? 1 : 0;
        rect(ctx, gx, gy, 2, 1, '#a08fc4');
        rect(ctx, gx + 2, gy - flap, 1, 1, '#a08fc4');
        rect(ctx, gx + 3, gy, 2, 1, '#a08fc4');
      }

      // shore
      rect(ctx, 0, 104, 320, 16, '#d9c9a3');
      dither(ctx, 0, 100, 320, 6, '#d9c9a3');
      for (let i = 0; i < 10; i++) {
        rect(ctx, (i * 41 + 13) % 320, 108 + (i % 3) * 3, 2, 1, '#c8b78e');
      }

      // the apprentice and Little Ink, watching
      const bob = Math.sin(frame / 34);
      const p = sprite('player_down');
      if (p) ctx.drawImage(p, 150, 88 + bob);
      const ink = sprite('npc_ink');
      if (ink) ctx.drawImage(ink, 172, 92 + Math.sin(frame / 20) * 2);

      // runes drifting out of the broken Lexicon
      const runes = ['ㄅ', 'ㄆ', 'ㄇ', 'ㄈ', 'ㄚ', 'ㄉ'];
      runes.forEach((g, i) => {
        const x = ((frame * 0.35 + i * 54) % 360) - 20;
        const y = 14 + Math.sin((frame / 40) + i) * 7;
        drawText(ctx, g, x + 1, y + 1, { size: 12, color: '#0b0a11' });
        drawText(ctx, g, x, y, { size: 12, color: '#f5d15b' });
      });

      screen.present();
    },
  });
  titleLoop.start();
}

function stopTitleScene() {
  titleLoop?.stop();
  titleLoop = null;
}

// --- zones ----------------------------------------------------------------

/**
 * The card that plays between zones.
 *
 * Purely a beat -- it takes the hard cut out of travelling and gives the zone
 * name somewhere to land. Skipped entirely under reduced motion.
 */
function showZoneCard(zone) {
  return new Promise((resolve) => {
    if (!zone || getState().settings.reducedMotion) return resolve();
    const card = el('div', { class: 'zone-card' },
      el('span', { class: 'zone-card-hanzi' }, zone.hanzi),
      el('h2', {}, zone.name),
      el('p', {}, zone.subtitle),
    );
    dom.overlay.append(card);
    setTimeout(() => {
      card.classList.add('is-out');
      setTimeout(() => { card.remove(); resolve(); }, 420);
    }, 1100);
  });
}

async function enterZone(zoneId) {
  const region = ZONE_BY_ID.get(zoneId);
  if (!region) return;
  stopTitleScene();
  dom.title.classList.add('is-hidden');
  dom.game.classList.remove('is-hidden');
  dismissAllModals();
  clear(dom.overlay);

  world?.stop();
  scene = region;
  await showZoneCard(region);
  world = new Overworld({
    host: dom.overlay,
    canvas: dom.stage,
    zone: region,
    onZoneCleared: (id) => onZoneCleared(id),
    onEnterVillage: (runeId) => enterVillage(runeId, region),
    onHudChange: () => refreshHud(),
  });
  refreshHud();
  await world.start();
  refreshHud();
}

/**
 * Walk into a village.
 *
 * The village is a pseudo-zone built from the rune's own content, wearing the
 * colors of the region it stands in; leaving drops you back on the region map
 * where you were.
 */
async function enterVillage(runeId, region) {
  const villageZone = makeVillageZone(runeId, region);
  if (!villageZone) return;
  dismissAllModals();
  clear(dom.overlay);
  world?.stop();
  scene = villageZone;
  await showZoneCard(villageZone);
  world = new Overworld({
    host: dom.overlay,
    canvas: dom.stage,
    zone: villageZone,
    region,
    onExitVillage: () => enterZone(region.id),
    onHudChange: () => refreshHud(),
  });
  refreshHud();
  await world.start();
  refreshHud();
}

function travelTo(zoneId) {
  enterZone(zoneId);
}

async function onZoneCleared(zoneId) {
  const next = zoneId + 1;
  if (!ZONE_BY_ID.has(next)) return finale();
  update((s) => { s.progress.currentZone = next; s.player.hp = s.player.maxHp; });
  world?.stop();
  await showDialog(dom.overlay, [
    `${ZONE_BY_ID.get(zoneId).name} is behind you.`,
    `Ahead: ${ZONE_BY_ID.get(next).name} -- ${ZONE_BY_ID.get(next).subtitle}.`,
  ]);
  enterZone(next);
}

async function finale() {
  world?.stop();
  stopMusic();
  playMusic('victory');
  await showCutscene(dom.overlay, CUTSCENES.zone10_close);
  const state = getState();
  const accuracy = state.stats.answers ? Math.round((state.stats.correct / state.stats.answers) * 100) : 0;
  await showDialog(dom.overlay, [
    `Runes recovered: ${Object.keys(state.progress.runes).length} of 42.`,
    `Answers: ${state.stats.answers}, accuracy ${accuracy}%, best combo x${state.stats.bestCombo}.`,
    'The Dojo stays open. So does every island -- go back and clean up the runes you still fumble.',
  ]);
  showTitle();
}

// --- pause ----------------------------------------------------------------

function openPause() {
  openPauseMenu(dom.overlay, {
    onAction: (id) => {
      switch (id) {
        case 'spellbook': openSpellbook(dom.overlay); break;
        case 'chart': openChart(dom.overlay); break;
        case 'dojo': openDojo(dom.overlay); break;
        case 'map': openWorldMap(dom.overlay, { onTravel: travelTo }); break;
        case 'stats': openStats(dom.overlay); break;
        case 'settings': openSettings(dom.overlay); break;
        case 'controls': openControls(dom.overlay); break;
        case 'title': world?.stop(); showTitle(); break;
        default: break;
      }
    },
  });
}

// --- achievements ---------------------------------------------------------

/**
 * Award anything the save now qualifies for.
 *
 * Runs on every state change, which means it also runs from inside the
 * `update()` it makes -- the guard stops that from recursing.
 */
let awarding = false;
function checkAchievements() {
  if (awarding) return;
  const state = getState();
  const fresh = newlyEarned(state, state.progress.achievements || []);
  if (!fresh.length) return;
  awarding = true;
  try {
    update((s) => {
      if (!s.progress.achievements) s.progress.achievements = [];
      s.progress.achievements.push(...fresh);
    });
  } finally {
    awarding = false;
  }
  fresh.forEach((id, i) => {
    const a = ACHIEVEMENT_BY_ID.get(id);
    if (!a) return;
    setTimeout(() => {
      toast({ title: a.name, body: a.blurb, hanzi: a.hanzi });
      sfx('levelUp');
    }, i * 700);
  });
}

// --- HUD ------------------------------------------------------------------

function refreshHud() {
  const state = getState();
  const region = ZONE_BY_ID.get(state.progress.currentZone);
  const here = scene || region;
  if (here) {
    dom.hudZone.textContent = `${here.hanzi} ${here.name}`;
    if (here.isVillage) {
      dom.hudRunes.textContent = state.progress.runes[here.rune] ? 'rune recovered' : 'rune unclaimed';
    } else {
      const runes = zoneRuneIds(here);
      const have = runes.filter((r) => state.progress.runes[r]).length;
      dom.hudRunes.textContent = runes.length ? `${have}/${runes.length} villages` : '';
    }
  }
  renderHearts(dom.hudHearts);
  dom.hudLevel.textContent = `Lv ${state.player.level}`;
  const need = xpForLevel(state.player.level);
  dom.hudXp.style.width = `${Math.min(100, (state.player.xp / need) * 100)}%`;
}

function zoneName(id) {
  return ZONE_BY_ID.get(id)?.name || 'Unknown shore';
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
