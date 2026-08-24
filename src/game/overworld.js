/**
 * The overworld: walking around a zone and bumping into things.
 *
 * Movement is grid-based with a short tween between tiles, which is what makes
 * a 16px world feel like an RPG rather than a spreadsheet. Everything that
 * blocks a tile is interacted with by walking into it -- there is no separate
 * "use" verb to remember, and it works identically with a thumb on a d-pad.
 *
 * The scene owns no persistent state of its own: what has been collected,
 * whether the gate is open and whether the boss is down all live in the save,
 * so closing the tab mid-zone loses nothing but your position.
 */

import { createScreen, drawSprite, drawText, textWidth, rect, dither, TILE } from '../engine/pixel.js';
import { sprite, foeSprite, playerSprite, bossSprite } from '../engine/sprites.js';
import { tile as terrainTile, tileHash } from '../engine/tiles.js';
import { loadMap, isSolidTile, entityAt } from '../engine/tilemap.js';
import { createLoop } from '../engine/loop.js';
import { heldDirs, setMode, clearHeld } from '../engine/input.js';
import { bus } from '../core/events.js';
import { getState, update, zoneState, xpForLevel } from '../core/store.js';
import { sfx, speak, playMusic } from '../core/audio.js';
import { runeById } from '../data/zhuyin.js';
import { zoneRuneIds, runesUpTo, ITEMS, BOSSES } from '../data/worlds.js';
import { CUTSCENES } from '../data/story.js';
import { trophyLines } from '../data/villages.js';
import { exampleWordFor } from '../data/vocabulary.js';
import { showDialog, showCutscene, showRuneCard } from '../ui/dialog.js';
import { startBattle } from './battle.js';
import { runPuzzle } from './puzzle.js';

const MOVE_MS = 130;
const FOE_STEP_MS = 900;

const ZONE_MUSIC = {
  1: 'harbor', 2: 'terrace', 3: 'kiln', 4: 'pagoda', 5: 'ruins',
  6: 'salt', 7: 'heights', 8: 'cistern', 9: 'temple', 10: 'lexicon',
};

export class Overworld {
  /**
   * @param {object} opts
   * @param {HTMLElement} opts.host     overlay host for battles and dialogs
   * @param {HTMLCanvasElement} opts.canvas
   * @param {object} opts.zone          a region from worlds.js, or a village
   *                                    pseudo-zone from game/village.js
   * @param {object} [opts.region]      for a village, the region it sits in
   * @param {(zoneId:number)=>void} opts.onZoneCleared
   * @param {(runeId:string)=>void} opts.onEnterVillage
   * @param {()=>void} opts.onExitVillage
   * @param {()=>void} opts.onHudChange
   */
  constructor(opts) {
    this.opts = opts;
    this.zone = opts.zone;
    this.map = loadMap(this.zone);
    this.busy = false;
    this.frame = 0;
    this.offs = [];
    this.messages = [];

    const saved = zoneState(this.zone.id);
    this.taken = new Set(saved.taken || []);
    this.gateOpen = !!saved.gateOpen;
    this.bossDefeated = !!saved.bossDefeated;

    // Entities the save says are gone stay gone.
    for (const e of this.map.entities) {
      if (this.taken.has(e.marker)) e.removed = true;
      if (e.kind === 'gate' && this.gateOpen) e.opened = true;
      if (e.kind === 'boss' && this.bossDefeated) e.removed = true;
    }

    this.player = {
      tx: this.map.spawn.x, ty: this.map.spawn.y,
      px: this.map.spawn.x * TILE, py: this.map.spawn.y * TILE,
      dir: 'down', moving: false, from: null, to: null, t: 0, step: 0,
    };

    this.foes = this.map.entities
      .filter((e) => e.kind === 'foe' && !e.removed)
      .map((e) => ({
        entity: e, tx: e.x, ty: e.y, px: e.x * TILE, py: e.y * TILE,
        homeX: e.x, homeY: e.y, cooldown: 400 + Math.random() * 900,
        moving: false, from: null, to: null, t: 0,
      }));

    this.camera = { x: 0, y: 0 };
    /** Short-lived sparks: {x, y, vx, vy, life, max, color}. */
    this.particles = [];
  }

  /** Throw a burst of sparks out of a tile, for pickups and unlocked gates. */
  burst(tx, ty, color = '#f5d15b', count = 14) {
    if (getState().settings.reducedMotion) return;
    const cx = tx * TILE + TILE / 2;
    const cy = ty * TILE + TILE / 2;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 0.35 + Math.random() * 0.8;
      this.particles.push({
        x: cx, y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.35,
        life: 30 + Math.random() * 20,
        max: 50,
        color,
      });
    }
  }

  // --- lifecycle ----------------------------------------------------------

  async start() {
    this.screen = createScreen(this.opts.canvas);
    this.fit();
    this.resizeHandler = () => this.fit();
    window.addEventListener('resize', this.resizeHandler);

    this.loop = createLoop({
      update: (dt) => this.update(dt),
      render: () => this.render(),
    });
    this.loop.start();

    this.offs.push(bus.on('input:interact', () => this.interactAhead()));
    this.offs.push(bus.on('input:hint', () => this.showZoneHint()));

    update((s) => {
      const zs = s.progress.zones[this.zone.id] || (s.progress.zones[this.zone.id] = { taken: [], gateOpen: false, bossDefeated: false, visits: 0 });
      zs.visits += 1;
      if (!this.zone.isVillage) {
        s.progress.currentZone = this.zone.id;
        s.progress.furthestZone = Math.max(s.progress.furthestZone, this.zone.id);
      }
    });

    playMusic(this.musicTheme());
    setMode('overworld');

    await this.playCutsceneOnce(this.zone.openCutscene);
    this.pushMessage(`${this.zone.name} -- ${this.zone.subtitle}`, 4000);
    this.opts.onHudChange?.();
  }

  stop() {
    this.loop?.stop();
    this.offs.forEach((off) => off());
    this.offs = [];
    window.removeEventListener('resize', this.resizeHandler);
    clearHeld();
  }

  /** A village borrows the music of the region it stands in. */
  musicTheme() {
    const regionId = this.zone.isVillage ? (this.opts.region?.id ?? 1) : this.zone.id;
    return ZONE_MUSIC[regionId] || 'harbor';
  }

  fit() {
    const wrap = this.opts.canvas.parentElement;
    const availW = (wrap?.clientWidth || 640) - 16;
    // Measure from the top of the stage to the bottom of the window rather than
    // guessing a fraction, so the world gets every whole pixel-scale it can.
    const top = wrap?.getBoundingClientRect().top ?? 80;
    const reserved = document.getElementById('touch-controls')?.offsetHeight || 0;
    const availH = Math.max(192, window.innerHeight - top - reserved - 28);
    this.screen.resize(availW, availH, 5);
  }

  async playCutsceneOnce(id) {
    if (!id) return;
    const state = getState();
    if (state.progress.seenCutscenes.includes(id)) return;
    const scene = CUTSCENES[id];
    if (!scene) return;
    update((s) => { s.progress.seenCutscenes.push(id); });
    setMode('locked');
    await showCutscene(this.opts.host, scene);
    setMode('overworld');
  }

  // --- update -------------------------------------------------------------

  update(dt) {
    this.frame += 1;
    this.tickMessages(dt);
    this.tickParticles();
    if (this.busy) return;

    this.updatePlayer(dt);
    this.updateFoes(dt);
    this.updateCamera();
  }

  updatePlayer(dt) {
    const p = this.player;
    if (p.moving) {
      p.t += dt;
      const k = Math.min(1, p.t / MOVE_MS);
      p.px = p.from.x * TILE + (p.to.x - p.from.x) * TILE * k;
      p.py = p.from.y * TILE + (p.to.y - p.from.y) * TILE * k;
      if (k >= 1) {
        p.moving = false;
        p.tx = p.to.x; p.ty = p.to.y;
        p.px = p.tx * TILE; p.py = p.ty * TILE;
        p.step = (p.step + 1) % 4;
        this.onArrive();
      }
      return;
    }

    const dirs = heldDirs();
    if (!dirs.length) return;
    const dir = dirs[dirs.length - 1];
    p.dir = dir;
    const [dx, dy] = DIRS[dir];
    const nx = p.tx + dx;
    const ny = p.ty + dy;

    if (this.tryEnter(nx, ny)) {
      p.moving = true;
      p.t = 0;
      p.from = { x: p.tx, y: p.ty };
      p.to = { x: nx, y: ny };
      if (this.frame % 8 === 0) sfx('step');
    }
  }

  /** @returns {boolean} whether the player may start moving into this cell */
  tryEnter(x, y) {
    if (x < 0 || y < 0 || x >= this.map.width || y >= this.map.height) return false;
    if (isSolidTile(this.map, x, y)) return false;

    const foe = this.foes.find((f) => f.tx === x && f.ty === y && !f.entity.removed);
    if (foe) { this.startFoeBattle(foe); return false; }

    const e = entityAt(this.map, x, y);
    if (!e) return true;

    switch (e.kind) {
      case 'exit':
        return true;
      case 'village':
        this.enterVillage(e);
        return false;
      case 'shrine':
        this.attemptShrine(e);
        return false;
      case 'gate':
        if (this.gateOpen) return true;
        this.openGate(e);
        return false;
      case 'boss':
        this.startBossBattle(e);
        return false;
      case 'npc':
        this.talkTo(e);
        return false;
      case 'sign':
        this.readSign(e);
        return false;
      case 'chest':
        this.openChest(e);
        return false;
      default:
        return true;
    }
  }

  onArrive() {
    const e = entityAt(this.map, this.player.tx, this.player.ty);
    if (!e) return;
    if (e.kind === 'portal') this.usePortal(e);
    else if (e.kind === 'exit') this.leaveVillage();
  }

  updateFoes(dt) {
    for (const foe of this.foes) {
      if (foe.entity.removed) continue;
      if (foe.moving) {
        foe.t += dt;
        const k = Math.min(1, foe.t / (MOVE_MS * 2));
        foe.px = foe.from.x * TILE + (foe.to.x - foe.from.x) * TILE * k;
        foe.py = foe.from.y * TILE + (foe.to.y - foe.from.y) * TILE * k;
        if (k >= 1) {
          foe.moving = false;
          foe.tx = foe.to.x; foe.ty = foe.to.y;
          foe.px = foe.tx * TILE; foe.py = foe.ty * TILE;
          if (foe.tx === this.player.tx && foe.ty === this.player.ty) this.startFoeBattle(foe);
        }
        continue;
      }
      foe.cooldown -= dt;
      if (foe.cooldown > 0) continue;
      foe.cooldown = FOE_STEP_MS + Math.random() * 900;

      // Drift toward the player when close, otherwise wander near home.
      const dxp = this.player.tx - foe.tx;
      const dyp = this.player.ty - foe.ty;
      const near = Math.abs(dxp) + Math.abs(dyp) <= 4;
      let options;
      if (near) {
        options = [];
        if (dxp) options.push(dxp > 0 ? 'right' : 'left');
        if (dyp) options.push(dyp > 0 ? 'down' : 'up');
      } else {
        options = ['up', 'down', 'left', 'right'].filter((d) => {
          const [dx, dy] = DIRS[d];
          return Math.abs(foe.tx + dx - foe.homeX) <= 3 && Math.abs(foe.ty + dy - foe.homeY) <= 3;
        });
      }
      const dir = options[Math.floor(Math.random() * options.length)];
      if (!dir) continue;
      const [dx, dy] = DIRS[dir];
      const nx = foe.tx + dx;
      const ny = foe.ty + dy;
      if (isSolidTile(this.map, nx, ny)) continue;
      if (entityAt(this.map, nx, ny)) continue;
      if (this.foes.some((o) => o !== foe && !o.entity.removed && o.tx === nx && o.ty === ny)) continue;
      foe.moving = true; foe.t = 0;
      foe.from = { x: foe.tx, y: foe.ty };
      foe.to = { x: nx, y: ny };
    }
  }

  updateCamera() {
    const viewW = this.screen.w;
    const viewH = this.screen.h;
    const worldW = this.map.width * TILE;
    const worldH = this.map.height * TILE;
    let cx = this.player.px + TILE / 2 - viewW / 2;
    let cy = this.player.py + TILE / 2 - viewH / 2;
    cx = Math.max(0, Math.min(worldW - viewW, cx));
    cy = Math.max(0, Math.min(worldH - viewH, cy));
    if (worldW < viewW) cx = (worldW - viewW) / 2;
    if (worldH < viewH) cy = (worldH - viewH) / 2;
    this.camera.x = Math.round(cx);
    this.camera.y = Math.round(cy);
  }

  // --- interactions -------------------------------------------------------

  interactAhead() {
    const [dx, dy] = DIRS[this.player.dir];
    const e = entityAt(this.map, this.player.tx + dx, this.player.ty + dy);
    if (!e) return;
    if (e.kind === 'npc') this.talkTo(e);
    else if (e.kind === 'sign') this.readSign(e);
    else if (e.kind === 'chest') this.openChest(e);
  }

  async withOverlay(fn) {
    this.busy = true;
    clearHeld();
    try { return await fn(); } finally {
      this.busy = false;
      setMode('overworld');
      this.opts.onHudChange?.();
    }
  }

  enterVillage(e) {
    if (this.busy) return;
    this.opts.onEnterVillage?.(e.rune);
  }

  leaveVillage() {
    if (this.busy) return;
    sfx('select');
    this.opts.onExitVillage?.();
  }

  /**
   * The trophy shrine.
   *
   * The villagers have just told you the sound, the key and the origin; the
   * shrine asks you to give all three back. Only then is the rune yours -- and
   * with it a Rune Call, which is why the moment is worth a scene.
   */
  async attemptShrine(e) {
    if (this.busy) return;
    const runeId = e.rune;
    const already = !!getState().progress.runes[runeId];
    if (already) {
      await this.withOverlay(() => showDialog(this.opts.host, [
        { speaker: null, text: `The shrine is quiet. ${e.glyph} already answers to you.` },
      ]));
      return;
    }

    const won = await this.withOverlay(() => runPuzzle({
      host: this.opts.host,
      trial: { runeId, glyph: e.glyph },
      pool: [runeId],
      unlocked: [...Object.keys(getState().progress.runes), runeId],
      maxZone: this.opts.region?.id ?? 10,
    }));
    if (!won) {
      this.pushMessage('The shrine goes still. Ask the villagers again.', 3000);
      return;
    }

    sfx('pickup');
    this.burst(e.x, e.y, '#f5d15b', 26);
    update((s) => {
      if (!s.progress.runes[runeId]) {
        s.progress.runes[runeId] = { seen: 0, correct: 0, streak: 0, best: 0, box: 0, due: 0, avgMs: 0, strength: 0 };
      }
      s.player.ink += 1;
    });
    this.awardXp(35);
    playMusic('victory');
    await this.withOverlay(() => showDialog(this.opts.host, trophyLines(runeId)));
    playMusic(this.musicTheme());
    this.pushMessage('The road out is south.', 3000);
  }

  markTaken(e) {
    e.removed = true;
    this.taken.add(e.marker);
    update((s) => {
      const zs = s.progress.zones[this.zone.id];
      if (!zs.taken.includes(e.marker)) zs.taken.push(e.marker);
    });
  }

  async talkTo(e) {
    await this.withOverlay(() => showDialog(
      this.opts.host,
      e.lines.map((text) => ({ speaker: e.speaker, name: e.name, text })),
    ));
  }

  async readSign(e) {
    await this.withOverlay(() => showDialog(this.opts.host, [e.text]));
  }

  async openChest(e) {
    if (this.taken.has(e.marker)) return;
    const item = ITEMS[e.item];
    sfx('pickup');
    this.burst(e.x, e.y, '#f0913f', 12);
    this.markTaken(e);
    update((s) => {
      if (item.effect.maxHp) { s.player.maxHp += item.effect.maxHp; s.player.hp = s.player.maxHp; }
      else if (item.effect.atk) s.player.atk += item.effect.atk;
      else if (item.effect.ink) s.player.ink += item.effect.ink;
      else s.player.items[e.item] = (s.player.items[e.item] || 0) + 1;
    });
    await this.withOverlay(() => showDialog(this.opts.host, [
      `You find a ${item.name}. ${item.blurb}`,
    ]));
  }

  async openGate(e) {
    const opened = await this.withOverlay(() => runPuzzle({
      host: this.opts.host,
      challenge: e.challenge,
      prompt: e.prompt,
      pool: this.battlePool(),
      unlocked: this.unlockedRunes(),
      maxZone: this.zone.id,
    }));
    if (!opened) return;
    this.gateOpen = true;
    e.opened = true;
    this.burst(e.x, e.y, '#ffffff', 22);
    update((s) => { s.progress.zones[this.zone.id].gateOpen = true; });
    this.pushMessage('The gate is open.', 2500);
  }

  async startFoeBattle(foe) {
    if (this.busy || foe.entity.removed) return;
    const result = await this.withOverlay(() => startBattle({
      host: this.opts.host,
      foe: foe.entity.foe,
      zone: this.zone,
      pool: this.battlePool(),
      unlocked: this.unlockedRunes(),
    }));
    playMusic(this.musicTheme());
    if (result.victory) {
      this.burst(foe.tx, foe.ty, '#e4564a', 16);
      foe.entity.removed = true;
      this.markTaken(foe.entity);
      this.awardXp(result.xp);
      this.checkZoneProgress();
    } else {
      this.handleDefeat();
    }
  }

  async startBossBattle(e) {
    if (this.busy) return;
    if (this.zone.bossCutscene) await this.playCutsceneOnce(this.zone.bossCutscene);
    const result = await this.withOverlay(() => startBattle({
      host: this.opts.host,
      boss: e.boss,
      zone: this.zone,
      pool: this.battlePool(),
      unlocked: this.unlockedRunes(),
    }));
    if (!result.victory) { this.handleDefeat(); return; }

    e.removed = true;
    this.bossDefeated = true;
    update((s) => { s.progress.zones[this.zone.id].bossDefeated = true; });
    this.awardXp(result.xp + (this.zone.reward?.xp || 0));

    const rewardItem = this.zone.reward?.item;
    if (rewardItem) {
      const item = ITEMS[rewardItem];
      update((s) => {
        if (item.effect.maxHp) { s.player.maxHp += item.effect.maxHp; s.player.hp = s.player.maxHp; }
        else if (item.effect.atk) s.player.atk += item.effect.atk;
        else if (item.effect.ink) s.player.ink += item.effect.ink;
        else s.player.items[rewardItem] = (s.player.items[rewardItem] || 0) + 1;
      });
    }

    update((s) => {
      if (!s.progress.clearedZones.includes(this.zone.id)) s.progress.clearedZones.push(this.zone.id);
      s.player.hp = s.player.maxHp;
    });

    playMusic('victory');
    await this.withOverlay(async () => {
      const boss = BOSSES[e.boss];
      await showDialog(this.opts.host, [
        `${boss.name} comes apart. The zone is yours.`,
        this.zone.reward?.item ? `Reward: ${ITEMS[this.zone.reward.item].name}. ${ITEMS[this.zone.reward.item].blurb}` : null,
      ].filter(Boolean));
      if (this.zone.closeCutscene) {
        const scene = CUTSCENES[this.zone.closeCutscene];
        if (scene && !getState().progress.seenCutscenes.includes(this.zone.closeCutscene)) {
          update((s) => { s.progress.seenCutscenes.push(this.zone.closeCutscene); });
          await showCutscene(this.opts.host, scene);
        }
      }
    });
    playMusic(this.musicTheme());
    this.pushMessage('The portal is awake. Step through when you are ready.', 5000);
  }

  async usePortal() {
    if (this.busy) return;
    if (!this.bossDefeated) {
      this.pushMessage('The portal is cold. Something in this zone is still holding it shut.', 3000);
      return;
    }
    sfx('gate');
    this.opts.onZoneCleared?.(this.zone.id);
  }

  async handleDefeat() {
    await this.withOverlay(() => showDialog(this.opts.host, [
      'You wake up back where you came in. Nothing is lost but time.',
      'Hearts restored. Try a different order -- the weak runes are the ones that hurt.',
    ]));
    update((s) => { s.player.hp = s.player.maxHp; });
    this.player.tx = this.map.spawn.x;
    this.player.ty = this.map.spawn.y;
    this.player.px = this.player.tx * TILE;
    this.player.py = this.player.ty * TILE;
    this.player.moving = false;
    playMusic(this.musicTheme());
    this.opts.onHudChange?.();
  }

  awardXp(xp) {
    if (!xp) return;
    update((s) => {
      s.player.xp += xp;
      let need = xpForLevel(s.player.level);
      while (s.player.xp >= need) {
        s.player.xp -= need;
        s.player.level += 1;
        s.player.maxHp += 1;
        s.player.hp = s.player.maxHp;
        if (s.player.level % 3 === 0) s.player.atk += 1;
        s.player.ink += 1;
        need = xpForLevel(s.player.level);
        this.pushMessage(`Level ${s.player.level}! Max HP up.`, 3500);
        sfx('levelUp');
      }
    });
    this.opts.onHudChange?.();
  }

  /** Villages whose rune is still unrecovered. */
  unvisitedVillages() {
    const known = getState().progress.runes;
    return this.map.entities.filter((e) => e.kind === 'village' && !known[e.rune]);
  }

  checkZoneProgress() {
    if (this.zone.isVillage) return;
    if (this.map.entities.some((e) => e.kind === 'village') && !this.unvisitedVillages().length) {
      this.pushMessage('Every village in this region has given up its rune.', 3000);
    }
  }

  showZoneHint() {
    if (this.zone.isVillage) {
      const known = !!getState().progress.runes[this.zone.rune];
      this.pushMessage(known
        ? 'You have what you came for. The road out is south.'
        : 'Talk to all three neighbours, then try the shrine.', 3500);
      return;
    }
    const left = this.unvisitedVillages().length;
    const foes = this.foes.filter((f) => !f.entity.removed).length;
    const parts = [];
    if (left) parts.push(`${left} village${left > 1 ? 's' : ''} still holding a rune`);
    if (foes) parts.push(`${foes} foe${foes > 1 ? 's' : ''} roaming`);
    if (!this.gateOpen) parts.push('gate still shut');
    else if (!this.bossDefeated) parts.push('boss beyond the gate');
    else parts.push('portal is open');
    this.pushMessage(parts.join('  ·  '), 3500);
  }

  /** Runes a fight in this zone may quiz: everything learned so far. */
  battlePool() {
    const state = getState();
    const known = Object.keys(state.progress.runes);
    if (known.length) return known;
    return zoneRuneIds(this.zone);
  }

  unlockedRunes() {
    const state = getState();
    const known = Object.keys(state.progress.runes);
    return known.length ? known : runesUpTo(Math.max(1, this.zone.id - 1));
  }

  // --- messages -----------------------------------------------------------

  pushMessage(text, ms = 2500) {
    this.messages.push({ text, ms });
    if (this.messages.length > 3) this.messages.shift();
  }

  tickParticles() {
    if (!this.particles.length) return;
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.035;        // a little gravity, so sparks arc instead of drifting
      p.life -= 1;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  tickMessages(dt) {
    for (const m of this.messages) m.ms -= dt;
    this.messages = this.messages.filter((m) => m.ms > 0);
  }

  // --- rendering ----------------------------------------------------------

  render() {
    const { ctx, w, h } = this.screen;
    const cam = this.camera;
    const pal = this.zone.palette;

    rect(ctx, 0, 0, w, h, '#0b0a11');

    const x0 = Math.floor(cam.x / TILE);
    const y0 = Math.floor(cam.y / TILE);
    const x1 = Math.min(this.map.width - 1, Math.ceil((cam.x + w) / TILE));
    const y1 = Math.min(this.map.height - 1, Math.ceil((cam.y + h) / TILE));
    const waterFrame = Math.floor(this.frame / 18) % 3;
    // Foliage nudges between two of its four variants on a slow cycle, which
    // reads as a breeze without anyone having to animate anything.
    const swayFrame = Math.floor(this.frame / 45) % 2;

    for (let y = Math.max(0, y0); y <= y1; y++) {
      for (let x = Math.max(0, x0); x <= x1; x++) {
        const type = this.map.terrain[y][x];
        let variant;
        if (type === '~') variant = waterFrame;
        else if (type === '"' || type === '*' || type === 'T') {
          variant = (tileHash(x, y) + swayFrame) % 4;
        } else variant = tileHash(x, y) % 4;
        const img = terrainTile(type, pal, variant);
        ctx.drawImage(img, x * TILE - cam.x, y * TILE - cam.y);
      }
    }

    // Entities and the player, painted back to front.
    const drawables = [];
    for (const e of this.map.entities) {
      if (e.removed) continue;
      if (e.kind === 'gate' && this.gateOpen) continue;
      drawables.push({ y: e.y * TILE, draw: () => this.drawEntity(e, cam) });
    }
    for (const foe of this.foes) {
      if (foe.entity.removed) continue;
      drawables.push({ y: foe.py, draw: () => this.drawFoe(foe, cam) });
    }
    drawables.push({ y: this.player.py, draw: () => this.drawPlayer(cam) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    for (const p of this.particles) {
      const alpha = Math.min(1, p.life / 18);
      ctx.save();
      ctx.globalAlpha = alpha;
      rect(ctx, p.x - cam.x, p.y - cam.y, 2, 2, p.color);
      ctx.restore();
    }

    this.drawOverlay(ctx, w, h);
    this.screen.present();
  }

  drawEntity(e, cam) {
    const { ctx } = this.screen;
    const x = e.x * TILE - cam.x;
    const y = e.y * TILE - cam.y;
    const bob = Math.sin((this.frame + e.x * 9 + e.y * 5) / 26) * 1.5;

    switch (e.kind) {
      case 'village': {
        // A village gate flying the banner of the rune it keeps. Once that rune
        // is yours the banner goes grey, so a region reads at a glance.
        const done = !!getState().progress.runes[e.rune];
        const rune = runeById(e.rune);
        const glyph = rune?.glyph || rune?.display || 'ˉ';
        ctx.save();
        if (done) ctx.globalAlpha = 0.55;
        ctx.drawImage(sprite('villageGate'), x, y);
        ctx.restore();
        const gx = x + TILE / 2;
        const gy = y - 13 + (done ? 0 : bob);
        // Tone marks are tiny glyphs; draw them larger so a bell village's
        // banner reads from the same distance as a symbol village's.
        const size = rune?.glyph ? 14 : 20;
        drawText(ctx, glyph, gx + 1, gy + 1, { size, color: '#0b0a11', align: 'center' });
        drawText(ctx, glyph, gx, gy, { size, color: done ? '#6a5b8c' : '#f5d15b', align: 'center' });
        break;
      }
      case 'shrine': {
        const done = !!getState().progress.runes[e.rune];
        ctx.drawImage(sprite('shrine'), x, y - 2 + bob * 0.5);
        const gx = x + TILE / 2;
        // Clamped so a shrine at the top of a village still shows its banner.
        const gy = Math.max(2, y - 14 + bob);
        const size = /^[\u3105-\u3129]$/.test(e.glyph) ? 14 : 20;
        drawText(ctx, e.glyph, gx + 1, gy + 1, { size, color: '#0b0a11', align: 'center' });
        drawText(ctx, e.glyph, gx, gy, { size, color: done ? '#4fd0c0' : '#f5d15b', align: 'center' });
        break;
      }
      case 'exit': {
        ctx.drawImage(sprite('roadOut'), x, y);
        drawText(ctx, 'OUT', x + TILE / 2, y - 8, { size: 8, color: '#ded3f2', align: 'center' });
        break;
      }
      case 'chest':
        ctx.drawImage(sprite('chest'), x, y);
        break;
      case 'gate':
        ctx.drawImage(sprite('gate'), x, y);
        break;
      case 'sign':
        ctx.drawImage(sprite('sign'), x, y);
        break;
      case 'npc': {
        const name = {
          zhu: 'npc_zhu', lin: 'npc_lin', ink: 'npc_ink', villager: 'npc_villager',
        }[e.speaker] || 'npc_ink';
        const tint = e.speaker === 'villager' && this.zone.foeTint
          ? { g: this.zone.foeTint.body }
          : null;
        ctx.drawImage(tint ? sprite(name, tint) : sprite(name), x, y + bob);
        drawText(ctx, '!', x + TILE / 2, y - 7 + bob, { size: 8, color: '#f5d15b', align: 'center' });
        break;
      }
      case 'boss': {
        const img = bossSprite(BOSSES[e.boss]?.sprite || 'bossMute');
        ctx.drawImage(img, x - (img.width - TILE) / 2, y - (img.height - TILE) + bob);
        break;
      }
      case 'portal': {
        const active = this.bossDefeated;
        ctx.save();
        if (!active) ctx.globalAlpha = 0.35;
        ctx.drawImage(sprite('portal'), x, y + bob);
        ctx.restore();
        if (active) {
          drawText(ctx, 'EXIT', x + TILE / 2, y - 8, { size: 8, color: '#4fd0c0', align: 'center' });
        }
        break;
      }
      default:
        break;
    }
  }

  drawFoe(foe, cam) {
    const { ctx } = this.screen;
    const x = foe.px - cam.x;
    const y = foe.py - cam.y + Math.sin((this.frame + foe.homeX * 7) / 20) * 1.5;
    dither(ctx, x + 3, y + TILE - 3, TILE - 6, 3, '#0b0a11');
    const def = this.foeSprite(foe);
    ctx.drawImage(def, x, y);
  }

  foeSprite(foe) {
    return foeSprite(foe.entity.foe, this.zone.foeTint);
  }

  drawPlayer(cam) {
    const { ctx } = this.screen;
    const p = this.player;
    const x = p.px - cam.x;
    const y = p.py - cam.y;
    dither(ctx, x + 4, y + TILE - 3, TILE - 8, 3, '#0b0a11');
    const frameIndex = p.moving ? Math.floor(p.t / (MOVE_MS / 2)) + p.step : 0;
    const { name, flip } = playerSprite(p.dir, frameIndex);
    drawSprite(ctx, sprite(name), x, y, { flip });
  }

  drawOverlay(ctx, w, h) {
    // Toast messages, stacked from the bottom.
    let y = h - 14;
    for (let i = this.messages.length - 1; i >= 0; i--) {
      const m = this.messages[i];
      const alpha = Math.min(1, m.ms / 500);
      ctx.save();
      ctx.globalAlpha = alpha;
      drawTextBox(ctx, m.text, w / 2, y);
      ctx.restore();
      y -= 14;
    }
  }
}

function drawTextBox(ctx, text, cx, y) {
  const width = Math.min(300, textWidth(text, { size: 8 }) + 12);
  rect(ctx, cx - width / 2, y - 3, width, 12, '#0b0a11');
  rect(ctx, cx - width / 2, y - 3, width, 1, '#3f3557');
  drawText(ctx, text, cx, y, { size: 8, color: '#ded3f2', align: 'center' });
}

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
