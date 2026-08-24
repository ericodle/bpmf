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
import { createScreen, rect, dither, drawText } from './engine/pixel.js';
import { sprite } from './engine/sprites.js';
import { createLoop } from './engine/loop.js';
import { Overworld } from './game/overworld.js';
import { renderHearts } from './ui/hud.js';
import { showDialog, showCutscene } from './ui/dialog.js';
import { CUTSCENES, TAGLINES } from './data/story.js';
import { ZONE_BY_ID, zoneRuneIds } from './data/worlds.js';
import {
  openPanel, openPauseMenu, openSpellbook, openChart, openStats, openSettings, openWorldMap,
  openCredits, openControls,
} from './ui/menus.js';
import { openDojo } from './ui/dojo.js';
import { installDebugApi } from './core/debug.js';

const dom = {};
let world = null;
let titleLoop = null;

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
  bus.on('state:changed', () => refreshHud());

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

  clear(dom.titleMenu);
  const items = [];
  if (hasSave) {
    items.push(['Continue', `${zoneName(state.progress.currentZone)} · Lv ${state.player.level} · ${Object.keys(state.progress.runes).length}/42 runes`,
      () => enterZone(state.progress.currentZone)]);
  }
  items.push([hasSave ? 'New game' : 'Begin', 'Wash ashore at Bo Harbor', () => confirmNewGame(hasSave)]);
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

/** A small animated scene behind the logo: waves, and someone on the shore. */
function startTitleScene() {
  stopTitleScene();
  const screen = createScreen(dom.titleCanvas, 320, 120);
  screen.resize(dom.titleCanvas.parentElement?.clientWidth || 640, 240, 4);
  let frame = 0;
  titleLoop = createLoop({
    update: () => { frame += 1; },
    render: () => {
      const { ctx } = screen;
      rect(ctx, 0, 0, 320, 120, '#141122');
      // sky band + stars
      for (let i = 0; i < 40; i++) {
        const x = (i * 37 + 11) % 320;
        const y = (i * 17) % 46;
        if ((i + Math.floor(frame / 30)) % 7 === 0) continue;
        rect(ctx, x, y, 1, 1, '#3f3557');
      }
      // sea
      rect(ctx, 0, 62, 320, 58, '#2c5f9e');
      for (let y = 62; y < 120; y += 4) {
        const off = Math.round(Math.sin((frame / 24) + y) * 6);
        rect(ctx, 0, y, 320, 1, '#3f7fbf');
        rect(ctx, off + 40, y, 10, 1, '#5aa9e6');
        rect(ctx, off + 190, y + 2, 14, 1, '#5aa9e6');
      }
      // shore
      rect(ctx, 0, 104, 320, 16, '#d9c9a3');
      dither(ctx, 0, 100, 320, 6, '#d9c9a3');
      // the apprentice, watching
      const bob = Math.sin(frame / 34) * 1;
      const p = sprite('player_down');
      if (p) ctx.drawImage(p, 150, 88 + bob);
      const ink = sprite('npc_ink');
      if (ink) ctx.drawImage(ink, 172, 92 + Math.sin(frame / 20) * 2);
      // floating runes
      const runes = ['ㄅ', 'ㄆ', 'ㄇ', 'ㄈ', 'ㄚ'];
      runes.forEach((g, i) => {
        const x = ((frame * 0.35 + i * 64) % 360) - 20;
        const y = 16 + Math.sin((frame / 40) + i) * 6;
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

async function enterZone(zoneId) {
  stopTitleScene();
  dom.title.classList.add('is-hidden');
  dom.game.classList.remove('is-hidden');
  dismissAllModals();
  clear(dom.overlay);

  world?.stop();
  world = new Overworld({
    host: dom.overlay,
    canvas: dom.stage,
    zoneId,
    onZoneCleared: (id) => onZoneCleared(id),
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

// --- HUD ------------------------------------------------------------------

function refreshHud() {
  const state = getState();
  const zone = ZONE_BY_ID.get(state.progress.currentZone);
  if (zone) {
    dom.hudZone.textContent = `${zone.hanzi} ${zone.name}`;
    const runes = zoneRuneIds(zone);
    const have = runes.filter((r) => state.progress.runes[r]).length;
    dom.hudRunes.textContent = runes.length ? `${have}/${runes.length} runes` : '';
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
