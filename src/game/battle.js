/**
 * Battle: the RPG shell around a drill.
 *
 * A fight is a sequence of challenges. Answer correctly and you hit the foe
 * for brush damage plus speed and combo bonuses; answer wrong -- or let the
 * timer run out -- and it hits you. Bosses move through phases that change
 * which drill you are being asked, so the last fight of a zone is always
 * harder than the first.
 *
 * Every answer is also graded into the SRS, so fighting *is* studying.
 */

import { el, clear, registerModal } from '../ui/dom.js';
import { createKeyboardView } from '../ui/keyboardView.js';
import { renderHearts } from '../ui/hud.js';
import { createScreen, drawText, rect, dither } from '../engine/pixel.js';
import { sprite, foeSprite, bossSprite, playerSprite } from '../engine/sprites.js';
import { createLoop } from '../engine/loop.js';
import { bus } from '../core/events.js';
import { getState, update } from '../core/store.js';
import { grade as gradeRune } from '../core/srs.js';
import { setMode } from '../engine/input.js';
import { sfx, speak, playMusic } from '../core/audio.js';
import { makeRng } from '../core/rng.js';
import { generate, grade, expectedKeys, hintKeys, KIND_LABELS } from './challenges.js';
import { createComposer, formatSyllable } from './composer.js';
import { FOE_TYPES, BOSSES, ITEMS, zoneTimerScale } from '../data/worlds.js';
import {
  SPECIALS, EFFECTS, resolveCall, VOICE_MAX, VOICE_PER_CORRECT, VOICE_PER_FAST, VOICE_ON_FIZZLE,
} from '../data/specials.js';
import { strengthOf } from '../core/srs.js';
import { runeIdForKey } from '../data/keyboard.js';
import { runeById } from '../data/zhuyin.js';

const ARENA_W = 320;
const ARENA_H = 112;

/**
 * Run one battle. Resolves when it ends.
 *
 * @param {object} opts
 * @param {object} opts.host      element to mount into
 * @param {string} [opts.foe]     key of FOE_TYPES
 * @param {string} [opts.boss]    key of BOSSES
 * @param {object} opts.zone
 * @param {string[]} opts.pool    rune ids this fight may draw from
 * @param {string[]} opts.unlocked all rune ids the player knows
 * @returns {Promise<{victory:boolean, xp:number, answers:number, correct:number, bestCombo:number}>}
 */
export function startBattle(opts) {
  return new Promise((resolve) => {
    const battle = new Battle(opts, resolve);
    battle.begin();
  });
}

class Battle {
  constructor(opts, resolve) {
    this.opts = opts;
    this.resolve = resolve;
    this.rng = makeRng((Date.now() ^ 0x1f2e3d4c) >>> 0);

    const isBoss = !!opts.boss;
    const def = isBoss ? BOSSES[opts.boss] : FOE_TYPES[opts.foe];
    this.isBoss = isBoss;
    this.def = def;
    this.enemyMaxHp = def.hp;
    this.enemyHp = def.hp;
    this.phaseIndex = 0;
    this.phaseHits = 0;

    this.combo = 0;
    this.bestCombo = 0;
    this.answers = 0;
    this.correct = 0;
    this.hintUsed = false;
    this.charmed = false;

    this.timerMs = 0;
    this.timerMax = 0;
    this.paused = true;
    this.shake = 0;
    this.enemyFlash = 0;
    this.playerFlash = 0;
    this.frame = 0;
    this.finished = false;
    this.offs = [];
    /** Floating combat text: {text, x, y, vy, life, max, color}. */
    this.floaters = [];
    /** Frames left on the white flash that marks a boss changing phase. */
    this.phaseFlash = 0;

    // --- Rune Call ---
    /** Fills with correct answers; at VOICE_MAX you may call a rune. */
    this.voice = 0;
    /** True while the player is choosing which rune to call. */
    this.calling = false;
    /** A guard call blocks the next blow. */
    this.shield = false;
    /** A surge call doubles this many upcoming hits. */
    this.surge = 0;
  }

  // --- setup --------------------------------------------------------------

  begin() {
    const { host } = this.opts;
    this.root = el('div', {
      class: `battle ${this.isBoss ? 'is-boss' : ''}`,
      role: 'dialog', 'aria-modal': 'true',
      'aria-label': `${this.isBoss ? 'Boss fight' : 'Battle'}: ${this.def.name}`,
    });
    this.buildDom();
    host.append(this.root);
    setMode('typing');
    bus.emit('battle:started', this);
    playMusic(this.isBoss ? 'boss' : 'battle');
    sfx(this.isBoss ? 'boss' : 'hit');

    this.screen = createScreen(this.canvas, ARENA_W, ARENA_H);
    this.fitArena();
    this.resizeHandler = () => this.fitArena();
    window.addEventListener('resize', this.resizeHandler);

    this.releaseModal = registerModal(
      () => {
        this.feedbackNode.className = 'battle-feedback is-warn';
        this.feedbackNode.textContent = 'There is no walking away from this one.';
      },
      () => this.abandon(),
    );
    this.bind();
    this.loop = createLoop({
      update: (dt) => this.update(dt),
      render: () => this.render(),
    });
    this.loop.start();

    this.showIntro();
  }

  buildDom() {
    const state = getState();
    this.canvas = el('canvas', { class: 'battle-canvas', width: ARENA_W, height: ARENA_H });

    this.enemyNameNode = el('span', { class: 'battle-enemy-name' }, this.def.name);
    this.enemyHpFill = el('div', { class: 'bar-fill bar-enemy' });
    this.enemyHpText = el('span', { class: 'bar-text' }, `${this.enemyHp}/${this.enemyMaxHp}`);
    this.heartsNode = el('div', { class: 'battle-hearts' });
    this.comboNode = el('div', { class: 'battle-combo' }, '');
    this.voiceFill = el('div', { class: 'bar-fill bar-voice' });
    this.voiceLabel = el('span', { class: 'bar-text' }, 'VOICE');
    this.callBtn = el('button', {
      class: 'btn btn-call', type: 'button', disabled: true,
      onclick: () => this.toggleCalling(),
    }, 'Rune Call');

    this.promptGlyph = el('div', { class: 'prompt-glyph' });
    this.promptCaption = el('div', { class: 'prompt-caption' });
    this.promptInstruction = el('div', { class: 'prompt-instruction' });
    this.promptRegion = null;
    this.answerNode = el('div', { class: 'battle-answer' }, ' ');
    this.feedbackNode = el('div', { class: 'battle-feedback' }, ' ');
    this.timerFill = el('div', { class: 'timer-fill' });
    this.kindBadge = el('span', { class: 'battle-kind' }, '');
    this.speakBtn = el('button', {
      class: 'btn btn-icon', type: 'button', title: 'Hear it (P)',
      onclick: () => this.speakPrompt(),
    }, '▶ Hear');

    this.keyboard = createKeyboardView({ onKey: (k) => this.onKey({ key: k, char: k }) });
    this.keyboard.setHints(state.settings.hints);
    this.keyboard.setUnlocked(this.opts.unlocked || []);

    this.itemBar = el('div', { class: 'battle-items' });
    this.renderItems();

    this.root.append(
      el('div', { class: 'battle-top' },
        el('div', { class: 'battle-enemy-info' },
          this.enemyNameNode,
          el('span', { class: 'battle-enemy-hanzi' }, this.def.hanzi || ''),
          el('div', { class: 'bar bar-lg' }, this.enemyHpFill, this.enemyHpText),
        ),
        el('div', { class: 'battle-player-info' },
          this.heartsNode,
          this.comboNode,
          el('div', { class: 'bar bar-sm' }, this.voiceFill, this.voiceLabel)),
      ),
      el('div', { class: 'battle-stage' }, this.canvas),
      el('div', { class: 'battle-panel' },
        el('div', { class: 'battle-prompt', role: 'group', 'aria-live': 'polite', 'aria-label': 'Challenge' },
          el('div', { class: 'prompt-head' }, this.kindBadge, this.speakBtn),
          this.promptGlyph,
          this.promptCaption,
          this.promptInstruction,
        ),
        this.answerNode,
        el('div', { class: 'timer' }, this.timerFill),
        this.feedbackNode,
      ),
      this.keyboard.root,
      el('div', { class: 'battle-foot' },
        this.itemBar,
        this.callBtn,
        el('div', { class: 'battle-help' },
          el('kbd', {}, 'Tab'), ' call / hint  ',
          el('kbd', {}, 'Backspace'), ' undo  ',
          el('kbd', {}, 'Enter'), ' submit',
        ),
      ),
    );
    renderHearts(this.heartsNode);
  }

  fitArena() {
    const wrap = this.root.querySelector('.battle-stage');
    if (!wrap || !this.screen) return;
    const availW = wrap.clientWidth || ARENA_W;
    this.screen.resize(availW, ARENA_H * 4, 4);
  }

  bind() {
    this.offs.push(bus.on('type:key', (p) => this.onKey(p)));
    this.offs.push(bus.on('type:backspace', () => this.onBackspace()));
    this.offs.push(bus.on('type:submit', () => this.onSubmit()));
    this.offs.push(bus.on('type:hint', () => {
      // One key, two jobs, and the meter tells you which: lit means a call is
      // waiting, dark means a hint is the best Tab can do for you.
      if (this.calling || this.voice >= VOICE_MAX) this.toggleCalling();
      else this.useHint();
    }));
  }

  // --- flow ---------------------------------------------------------------

  showIntro() {
    this.feedbackNode.textContent = this.def.taunt || this.def.blurb || '';
    this.promptGlyph.textContent = this.isBoss ? '!' : '?';
    this.promptInstruction.textContent = 'Get ready...';
    setTimeout(() => {
      if (this.finished) return;
      this.paused = false;
      this.nextChallenge();
    }, this.isBoss ? 1600 : 900);
  }

  currentKind() {
    if (!this.isBoss) return this.def.challenge;
    const phases = this.def.phases || [{ challenge: 'key', hits: this.def.hp }];
    const phase = phases[Math.min(this.phaseIndex, phases.length - 1)];
    return phase.challenge;
  }

  nextChallenge() {
    if (this.finished) return;
    const state = getState();
    this.composer = createComposer();
    this.letters = '';
    this.hintUsed = false;

    this.challenge = generate(this.currentKind(), {
      pool: this.opts.pool,
      unlocked: this.opts.unlocked,
      records: state.progress.runes,
      rng: this.rng,
      maxZone: this.opts.zone ? this.opts.zone.id : 10,
    });

    this.askedAt = performance.now();
    const base = (this.def.timer || 6000)
      + (this.challenge.kind === 'compose' || this.challenge.kind === 'phrase' ? 4000 : 0);
    const ngPlus = getState().progress.newGamePlus ? 0.8 : 1;
    this.timerMax = Math.round(base * zoneTimerScale(this.opts.zone?.id) * ngPlus)
      + (this.charmed ? 3000 : 0);
    this.timerMs = this.timerMax;

    this.renderPrompt();
    this.renderBars();
    this.updateHighlight();
    bus.emit('challenge:asked', {
      source: 'battle',
      challenge: this.challenge,
      expected: () => expectedKeys(this.challenge, this.composer),
    });
    if (this.challenge.kind === 'sound' && this.challenge.speak) this.speakPrompt();
  }

  renderPrompt() {
    const c = this.challenge;
    this.kindBadge.textContent = KIND_LABELS[c.kind] || c.kind;
    this.promptInstruction.textContent = c.prompt.instruction || '';
    this.speakBtn.hidden = !c.speak;

    clear(this.promptGlyph);
    clear(this.promptCaption);

    if (c.prompt.glyph) {
      this.promptGlyph.append(el('span', { class: 'glyph-big' }, c.prompt.glyph));
    } else if (c.prompt.hanzi) {
      this.promptGlyph.append(
        el('span', { class: 'glyph-hanzi' }, c.prompt.hanzi),
      );
    } else if (c.prompt.sound) {
      this.promptGlyph.append(el('span', { class: 'glyph-sound' }, `"${c.prompt.sound}"`));
    }

    const bits = [];
    if (c.prompt.gloss) bits.push(c.prompt.gloss);
    if (c.prompt.pinyin && getState().settings.showRomanization && c.kind !== 'tone') bits.push(c.prompt.pinyin);
    if (c.prompt.zhuyin) bits.push(c.prompt.zhuyin);
    if (c.prompt.caption && !bits.length) bits.push(c.prompt.caption);
    if (bits.length) this.promptCaption.append(el('span', {}, bits.join('   ·   ')));

    this.renderAnswer();
    this.feedbackNode.textContent = ' ';
    this.feedbackNode.className = 'battle-feedback';
  }

  renderAnswer() {
    const c = this.challenge;
    if (!c) return;
    this.answerNode.classList.toggle('is-empty', c.input === 'key');
    if (c.input === 'letters') {
      this.answerNode.textContent = this.letters || '_';
      return;
    }
    if (c.input === 'compose') {
      const parts = this.composer.syllables.map(formatSyllable);
      const buf = this.composer.buffer;
      const pending = [buf.initial, buf.medial, buf.final].filter(Boolean).join('');
      const shown = [...parts, pending].filter(Boolean).join(' ');
      this.answerNode.textContent = shown || '_';
      this.answerNode.classList.toggle('is-partial', !!pending);
      return;
    }
    this.answerNode.textContent = ' ';
  }

  updateHighlight() {
    const state = getState();
    if (this.hintUsed) {
      this.keyboard.highlight(expectedKeys(this.challenge, this.composer));
      return;
    }
    this.keyboard.highlight(hintKeys(this.challenge, this.composer, state.settings, state.progress.runes));
  }

  // --- input --------------------------------------------------------------

  onKey(payload) {
    if (this.finished) return;
    const { key, char } = payload || {};
    if (this.calling) {
      if (key) this.fireCall(key);
      return;
    }
    if (this.paused || !this.challenge) return;
    const c = this.challenge;

    if (c.input === 'key') {
      if (!key) return;
      this.keyboard.press(key, true);
      setTimeout(() => this.keyboard.press(key, false), 90);
      this.submitAnswer({ key });
      return;
    }

    if (c.input === 'letters') {
      const ch = char || key;
      if (!ch || !/^[a-zü]$/i.test(ch)) return;
      this.letters += ch.toLowerCase();
      sfx('type');
      this.renderAnswer();
      return;
    }

    if (c.input === 'compose') {
      if (!key) return;
      const result = this.composer.press(key);
      if (result.type === 'noop') { sfx('back'); return; }
      sfx(result.type === 'commit' ? 'select' : 'type');
      this.keyboard.flash(key, 'good');
      this.renderAnswer();
      this.updateHighlight();
      const target = c.answer.target;
      if (this.composer.toPairs().length >= target.length) this.submitAnswer({ pairs: this.composer.toPairs() });
    }
  }

  onBackspace() {
    if (this.finished || !this.challenge) return;
    if (this.challenge.input === 'letters') {
      this.letters = this.letters.slice(0, -1);
      this.renderAnswer();
    } else if (this.challenge.input === 'compose') {
      this.composer.backspace();
      this.renderAnswer();
      this.updateHighlight();
    }
    sfx('back');
  }

  onSubmit() {
    if (this.finished || this.paused || !this.challenge) return;
    if (this.challenge.input === 'letters') this.submitAnswer({ letters: this.letters });
    else if (this.challenge.input === 'compose') this.submitAnswer({ pairs: this.composer.toPairs() });
  }

  useHint() {
    if (this.finished || !this.challenge) return;
    const state = getState();
    if (this.hintUsed) return;
    if (state.player.ink <= 0) {
      this.feedbackNode.textContent = 'No ink left. Find a flask.';
      this.feedbackNode.className = 'battle-feedback is-warn';
      return;
    }
    update((s) => { s.player.ink -= 1; });
    this.hintUsed = true;
    this.feedbackNode.textContent = this.challenge.hint || '';
    this.feedbackNode.className = 'battle-feedback is-hint';
    this.updateHighlight();
    this.renderItems();
    sfx('cursor');
  }

  /** How many runes the player could actually call. */
  ownedRuneIds() {
    return Object.keys(getState().progress.runes).filter((id) => SPECIALS[id]);
  }

  toggleCalling() {
    if (this.finished) return;
    if (this.calling) {
      this.calling = false;
      this.renderCallState();
      this.updateHighlight();
      sfx('back');
      return;
    }
    if (this.voice < VOICE_MAX) return;
    const owned = this.ownedRuneIds();
    if (!owned.length) {
      this.feedbackNode.className = 'battle-feedback is-warn';
      this.feedbackNode.textContent = 'You have no runes to call yet.';
      return;
    }
    this.calling = true;
    sfx('levelUp');
    this.renderCallState();
    this.keyboard.highlight(owned.map((id) => (id.startsWith('tone')
      ? { tone1: ' ', tone2: '6', tone3: '3', tone4: '4', tone5: '7' }[id]
      : runeById(id)?.key)).filter(Boolean));
  }

  renderCallState() {
    this.root.classList.toggle('is-calling', this.calling);
    if (this.calling) {
      this.feedbackNode.className = 'battle-feedback is-call';
      this.feedbackNode.textContent = 'RUNE CALL — press the key of a rune you have recovered.';
    } else {
      this.feedbackNode.className = 'battle-feedback';
      this.feedbackNode.textContent = ' ';
    }
  }

  /** Resolve a key pressed while calling. */
  fireCall(key) {
    const runeId = key === ' ' ? 'tone1' : runeIdForKey(key);
    const owned = runeId && getState().progress.runes[runeId];
    this.calling = false;
    this.root.classList.remove('is-calling');
    this.keyboard.highlight([]);

    if (!owned || !SPECIALS[runeId]) {
      this.voice = VOICE_ON_FIZZLE;
      sfx('wrong');
      this.keyboard.flash(key, 'bad');
      this.feedbackNode.className = 'battle-feedback is-bad';
      this.feedbackNode.textContent = runeId
        ? 'You have not recovered that rune. The voice scatters.'
        : 'Nothing lives on that key. The voice scatters.';
      this.renderBars();
      this.updateHighlight();
      return;
    }

    const state = getState();
    const call = resolveCall(runeId, strengthOf(state.progress.runes[runeId]), state.player.atk);
    this.voice = 0;
    sfx('victory');
    this.keyboard.flash(key, 'good');
    this.shake = 10;
    this.applyCall(call, runeId);
    this.renderBars();
    renderHearts(this.heartsNode);
    this.updateHighlight();
  }

  applyCall(call, runeId) {
    const glyph = runeById(runeId)?.glyph || SPECIALS[runeId].hanzi;
    const color = EFFECTS[call.effect].color;
    this.addFloater(`${glyph} ${call.name}`, 'player', color);
    this.feedbackNode.className = 'battle-feedback is-call';

    switch (call.effect) {
      case 'strike':
        this.damageEnemy(call.power);
        this.feedbackNode.textContent = `${call.name}! ${call.power} damage.`;
        break;
      case 'drain':
        this.damageEnemy(call.power);
        update((s) => { s.player.hp = Math.min(s.player.maxHp, s.player.hp + (call.heal || 1)); });
        this.feedbackNode.textContent = `${call.name}! ${call.power} damage, and a heart back.`;
        break;
      case 'mend':
        update((s) => { s.player.hp = Math.min(s.player.maxHp, s.player.hp + call.power); });
        this.feedbackNode.textContent = `${call.name}. ${call.power} heart${call.power === 1 ? '' : 's'} restored.`;
        break;
      case 'still':
        this.timerMax += call.power;
        this.timerMs += call.power;
        this.feedbackNode.textContent = `${call.name}. The clock loosens.`;
        break;
      case 'guard':
        this.shield = true;
        this.feedbackNode.textContent = `${call.name}. The next blow will not land.`;
        break;
      case 'surge':
        this.surge = call.power;
        this.feedbackNode.textContent = `${call.name}! Your next ${call.power} hits count double.`;
        break;
      case 'reveal':
        this.feedbackNode.textContent = `${call.name}. The answer was ${this.revealAnswer()}.`;
        break;
      default:
        break;
    }
    if (this.enemyHp <= 0) setTimeout(() => this.end(true), 700);
  }

  /** A reveal call solves the question in front of you -- for damage, not credit. */
  revealAnswer() {
    const c = this.challenge;
    if (!c) return '?';
    const shown = grade(c, {}).expected;
    this.damageEnemy(getState().player.atk);
    this.paused = true;
    setTimeout(() => {
      if (this.finished || this.enemyHp <= 0) return;
      this.paused = false;
      this.nextChallenge();
    }, 1200);
    return shown;
  }

  damageEnemy(amount) {
    this.enemyHp = Math.max(0, this.enemyHp - amount);
    this.enemyFlash = 18;
    this.addFloater(`-${amount}`, 'enemy', '#ffffff');
  }

  speakPrompt() {
    if (!this.challenge?.speak) return;
    const ok = speak(this.challenge.speak);
    if (!ok) {
      this.feedbackNode.textContent = 'No Mandarin voice installed in this browser.';
      this.feedbackNode.className = 'battle-feedback is-warn';
    }
  }

  // --- resolution ---------------------------------------------------------

  submitAnswer(response) {
    if (this.finished || this.paused) return;
    const ms = performance.now() - this.askedAt;
    const result = grade(this.challenge, response);
    this.paused = true;
    this.answers += 1;

    // Fold into the SRS, once per rune the challenge exercised.
    update((s) => {
      for (const id of this.challenge.runeIds) {
        s.progress.runes[id] = gradeRune(s.progress.runes[id], { correct: result.correct, ms });
      }
      s.stats.answers += 1;
      if (result.correct) {
        s.stats.correct += 1;
        if (!s.stats.fastestMs || ms < s.stats.fastestMs) s.stats.fastestMs = Math.round(ms);
      }
    });

    if (result.correct) this.onCorrect(ms, result);
    else this.onWrong(result);
  }

  onCorrect(ms, result) {
    this.correct += 1;
    this.combo += 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);

    const state = getState();
    const fast = ms < this.challenge.parMs;
    let damage = state.player.atk + (fast ? 1 : 0) + Math.floor(this.combo / 3);
    if (this.hintUsed) damage = Math.max(1, damage - 1);
    if (this.surge > 0) { damage *= 2; this.surge -= 1; }
    this.voice = Math.min(VOICE_MAX, this.voice + (fast ? VOICE_PER_FAST : VOICE_PER_CORRECT));

    this.enemyHp = Math.max(0, this.enemyHp - damage);
    this.enemyFlash = 18;
    this.shake = fast ? 8 : 6;
    this.addFloater(`-${damage}`, 'enemy', fast ? '#f5d15b' : '#ffffff');
    if (this.combo >= 3) this.addFloater(`x${this.combo}`, 'player', '#4fd0c0');
    sfx('correct');
    this.keyboard.highlight([]);

    this.feedbackNode.className = 'battle-feedback is-good';
    this.feedbackNode.textContent = fast
      ? `Clean hit! ${damage} damage${this.combo >= 3 ? `  (combo x${this.combo})` : ''}`
      : `Hit for ${damage}.`;
    this.renderBars();

    if (this.enemyHp <= 0) {
      setTimeout(() => this.end(true), 700);
      return;
    }
    this.phaseBeat = 0;
    this.advancePhase();
    setTimeout(() => { this.paused = false; this.nextChallenge(); }, 520 + (this.phaseBeat || 0));
  }

  onWrong(result) {
    this.combo = 0;
    if (this.shield) {
      // A guard call spends itself here, and the blow simply does not land.
      this.shield = false;
      sfx('hit');
      this.addFloater('BLOCKED', 'player', '#5aa9e6');
      this.feedbackNode.className = 'battle-feedback is-call';
      this.feedbackNode.textContent = `Turned aside. It was ${result.expected}.`;
      this.keyboard.highlight(expectedKeys(this.challenge, this.composer));
      setTimeout(() => { this.paused = false; this.nextChallenge(); }, 1400);
      return;
    }
    const dmg = this.def.atk || 1;
    sfx('wrong');
    this.playerFlash = 20;
    this.shake = 8;
    this.addFloater(`-${dmg}`, 'player', '#e4564a');
    update((s) => { s.player.hp = Math.max(0, s.player.hp - dmg); });
    sfx('hurt');
    renderHearts(this.heartsNode);
    this.renderBars();

    this.feedbackNode.className = 'battle-feedback is-bad';
    this.feedbackNode.textContent = `${this.def.name} strikes. It was ${result.expected}.`;
    if (this.challenge.input === 'key') this.keyboard.flash(this.challenge.answer.keys[0], 'bad');
    this.keyboard.highlight(expectedKeys(this.challenge, this.composer));

    if (getState().player.hp <= 0) {
      setTimeout(() => this.end(false), 900);
      return;
    }
    setTimeout(() => { this.paused = false; this.nextChallenge(); }, 1400);
  }

  advancePhase() {
    if (!this.isBoss) return;
    const phases = this.def.phases || [];
    if (!phases.length) return;
    this.phaseHits += 1;
    const phase = phases[Math.min(this.phaseIndex, phases.length - 1)];
    if (this.phaseHits >= (phase.hits || 3) && this.phaseIndex < phases.length - 1) {
      this.phaseIndex += 1;
      this.phaseHits = 0;
      this.feedbackNode.textContent = `${this.def.name} changes its shape!`;
      this.feedbackNode.className = 'battle-feedback is-warn';
      this.phaseFlash = 26;
      this.shake = 12;
      this.addFloater(KIND_LABELS[this.currentKind()] || '', 'enemy', '#e4564a');
      sfx('boss');
      // Hold a beat so the change lands before the next prompt appears.
      this.phaseBeat = 900;
    }
  }

  /** Pop a number or a word above someone in the arena. */
  addFloater(text, side, color) {
    this.floaters.push({
      text,
      x: side === 'enemy' ? ARENA_W - 62 : 46,
      y: ARENA_H - 74,
      vy: -0.42,
      life: 54,
      max: 54,
      color,
    });
  }

  update(dt) {
    this.frame += 1;
    if (this.shake > 0) this.shake -= 0.4;
    if (this.enemyFlash > 0) this.enemyFlash -= 1;
    if (this.playerFlash > 0) this.playerFlash -= 1;
    if (this.phaseFlash > 0) this.phaseFlash -= 1;
    for (const f of this.floaters) { f.y += f.vy; f.life -= 1; }
    if (this.floaters.length) this.floaters = this.floaters.filter((f) => f.life > 0);
    if (this.paused || this.finished || !this.challenge) return;
    if (this.calling) return;   // the clock waits while you choose a rune

    if (getState().settings.timers) {
      this.timerMs -= dt;
      if (this.timerMs <= 0) {
        this.timerMs = 0;
        const result = grade(this.challenge, {});
        this.paused = true;
        this.answers += 1;
        update((s) => {
          for (const id of this.challenge.runeIds) {
            s.progress.runes[id] = gradeRune(s.progress.runes[id], { correct: false, ms: this.timerMax });
          }
          s.stats.answers += 1;
        });
        this.feedbackNode.textContent = 'Too slow!';
        this.onWrong(result);
      }
    }
  }

  // --- rendering ----------------------------------------------------------

  renderBars() {
    const pct = Math.max(0, this.enemyHp / this.enemyMaxHp) * 100;
    this.enemyHpFill.style.width = `${pct}%`;
    this.enemyHpText.textContent = `${this.enemyHp}/${this.enemyMaxHp}`;
    this.comboNode.textContent = this.combo >= 2 ? `COMBO x${this.combo}` : '';
    this.comboNode.classList.toggle('is-hot', this.combo >= 5);

    const ready = this.voice >= VOICE_MAX;
    this.voiceFill.style.width = `${(this.voice / VOICE_MAX) * 100}%`;
    this.voiceFill.classList.toggle('is-ready', ready);
    this.voiceLabel.textContent = ready ? 'RUNE CALL — TAB' : 'VOICE';
    this.callBtn.disabled = !ready && !this.calling;
    this.callBtn.classList.toggle('is-ready', ready);
  }

  renderItems() {
    clear(this.itemBar);
    const state = getState();
    this.itemBar.append(el('span', { class: 'ink-count' }, `Ink ${state.player.ink}`));
    for (const [key, count] of Object.entries(state.player.items)) {
      if (!count) continue;
      const def = ITEMS[key];
      if (!def || !def.effect.heal && !def.effect.charm) continue;
      this.itemBar.append(el('button', {
        class: 'btn btn-item', type: 'button',
        onclick: () => this.useItem(key),
      }, `${def.name} x${count}`));
    }
  }

  useItem(key) {
    const def = ITEMS[key];
    const state = getState();
    if (!def || !(state.player.items[key] > 0)) return;
    update((s) => {
      s.player.items[key] -= 1;
      if (def.effect.heal) s.player.hp = Math.min(s.player.maxHp, s.player.hp + def.effect.heal);
    });
    if (def.effect.charm) {
      this.charmed = true;
      this.timerMs += 3000;
      this.timerMax += 3000;
    }
    sfx('pickup');
    renderHearts(this.heartsNode);
    this.renderItems();
    this.feedbackNode.textContent = `Used ${def.name}.`;
    this.feedbackNode.className = 'battle-feedback is-good';
  }

  render() {
    const { ctx } = this.screen;
    const shakeX = this.shake > 0 ? Math.round((Math.random() - 0.5) * this.shake) : 0;
    const shakeY = this.shake > 0 ? Math.round((Math.random() - 0.5) * this.shake) : 0;

    ctx.save();
    ctx.translate(shakeX, shakeY);
    // backdrop
    const dark = this.isBoss ? '#12101c' : '#1a1728';
    rect(ctx, -8, -8, ARENA_W + 16, ARENA_H + 16, dark);
    rect(ctx, 0, ARENA_H - 26, ARENA_W, 26, this.isBoss ? '#241f33' : '#2b2438');
    dither(ctx, 0, ARENA_H - 30, ARENA_W, 6, this.isBoss ? '#241f33' : '#2b2438');
    for (let i = 0; i < 6; i++) {
      const x = ((i * 61 + this.frame * 0.2) % (ARENA_W + 40)) - 20;
      rect(ctx, x, 10 + (i % 3) * 8, 2, 2, '#3f3557');
    }

    // enemy
    const bob = Math.sin(this.frame / 22) * 2;
    const enemyCanvas = this.isBoss
      ? bossSprite(this.def.sprite)
      : foeSprite(this.def.sprite, this.opts.zone?.foeTint);
    if (enemyCanvas) {
      const scale = this.isBoss ? 2 : 2;
      const ex = ARENA_W - 40 - (enemyCanvas.width * scale) / 2;
      const ey = ARENA_H - 34 - enemyCanvas.height * scale + bob;
      ctx.save();
      if (this.enemyFlash > 0 && this.enemyFlash % 6 < 3) ctx.globalAlpha = 0.35;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(enemyCanvas, Math.round(ex), Math.round(ey),
        enemyCanvas.width * scale, enemyCanvas.height * scale);
      ctx.restore();
      // shadow
      dither(ctx, ex + 6, ARENA_H - 32, enemyCanvas.width * scale - 12, 4, '#0b0a11');
    }

    // player
    const ps = playerSprite('right', Math.floor(this.frame / 16));
    const pc = sprite(ps.name);
    if (pc) {
      ctx.save();
      if (this.playerFlash > 0 && this.playerFlash % 6 < 3) ctx.globalAlpha = 0.3;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(pc, 34, ARENA_H - 34 - pc.height * 2, pc.width * 2, pc.height * 2);
      ctx.restore();
      dither(ctx, 38, ARENA_H - 32, 24, 4, '#0b0a11');
    }
    for (const f of this.floaters) {
      const fade = f.life / f.max;
      ctx.save();
      ctx.globalAlpha = Math.min(1, fade * 1.6);
      drawText(ctx, f.text, f.x + 1, f.y + 1, { size: 10, color: '#0b0a11', align: 'center', bold: true });
      drawText(ctx, f.text, f.x, f.y, { size: 10, color: f.color, align: 'center', bold: true });
      ctx.restore();
    }
    ctx.restore();

    if (this.phaseFlash > 0 && this.phaseFlash % 8 < 4) {
      ctx.save();
      ctx.globalAlpha = 0.35 * (this.phaseFlash / 26);
      rect(ctx, 0, 0, ARENA_W, ARENA_H, '#ffffff');
      ctx.restore();
    }

    drawText(ctx, this.isBoss ? 'BOSS' : this.def.name.toUpperCase(), ARENA_W - 4, 4,
      { size: 8, color: this.isBoss ? '#e4564a' : '#a08fc4', align: 'right' });

    this.screen.present();

    // timer bar
    if (this.timerMax) {
      const pct = getState().settings.timers ? Math.max(0, this.timerMs / this.timerMax) * 100 : 100;
      this.timerFill.style.width = `${pct}%`;
      this.timerFill.classList.toggle('is-urgent', pct < 30);
    }
  }

  // --- teardown -----------------------------------------------------------

  /** Forced teardown (zone change, reset). Resolves without a result banner. */
  abandon() {
    if (this.finished) return;
    this.finished = true;
    bus.emit('battle:ended', this);
    this.loop.stop();
    this.releaseModal?.();
    this.offs.forEach((off) => off());
    window.removeEventListener('resize', this.resizeHandler);
    this.keyboard.destroy();
    this.root.remove();
    this.resolve({ victory: false, abandoned: true, xp: 0, answers: this.answers, correct: this.correct, bestCombo: this.bestCombo });
  }

  end(victory) {
    if (this.finished) return;
    this.finished = true;
    bus.emit('battle:ended', this);
    this.loop.stop();
    this.releaseModal?.();
    this.offs.forEach((off) => off());
    window.removeEventListener('resize', this.resizeHandler);
    this.keyboard.destroy();

    const xp = victory ? Math.round((this.isBoss ? 40 : 12) + this.correct * 4 + this.bestCombo * 3) : 0;
    if (victory) {
      sfx('victory');
      update((s) => { s.stats.battlesWon += 1; s.stats.bestCombo = Math.max(s.stats.bestCombo, this.bestCombo); });
    } else {
      sfx('death');
      update((s) => { s.stats.deaths += 1; });
    }

    const banner = el('div', { class: `battle-result ${victory ? 'is-win' : 'is-lose'}` },
      el('h2', {}, victory ? 'DEFEATED' : 'YOU FALL'),
      el('p', {}, victory
        ? `${this.def.name} scatters. +${xp} XP`
        : 'The runes slip out of your hands.'),
      el('p', { class: 'battle-result-stats' },
        `${this.correct}/${this.answers} correct  ·  best combo x${this.bestCombo}`),
    );
    this.root.append(banner);

    setTimeout(() => {
      this.root.remove();
      this.resolve({
        victory, xp,
        answers: this.answers,
        correct: this.correct,
        bestCombo: this.bestCombo,
      });
    }, victory ? 1500 : 1800);
  }
}
