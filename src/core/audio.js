/**
 * Sound: synthesized chiptune music, synthesized SFX, and Mandarin speech.
 *
 * Nothing is downloaded. Effects are short WebAudio envelopes, music is a
 * pentatonic sequencer, and pronunciation uses the browser's own zh-TW voice
 * when one exists. That keeps the whole game a static folder with no assets to
 * lose, and means it works offline.
 *
 * The AudioContext cannot start before a gesture, so `unlock()` is called from
 * the first key press or tap.
 */

import { getState } from './store.js';

let ctx = null;
let masterGain = null;
let musicGain = null;
let sfxGain = null;
let unlocked = false;

function s() { return getState().settings; }

export function unlock() {
  if (unlocked) return true;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    ctx = new Ctor();
    masterGain = ctx.createGain();
    masterGain.gain.value = s().volume ?? 0.6;
    masterGain.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0.35;
    musicGain.connect(masterGain);
    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.9;
    sfxGain.connect(masterGain);
    unlocked = true;
  } catch (err) {
    console.warn('[audio] unavailable', err);
    return false;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return true;
}

export function setVolume(v) {
  if (masterGain) masterGain.gain.value = v;
}

// --- SFX ------------------------------------------------------------------

function blip({ type = 'square', from = 660, to = 660, dur = 0.09, gain = 0.25, delay = 0 }) {
  if (!unlocked || !s().sfx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(sfxGain);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise({ dur = 0.18, gain = 0.2, delay = 0, filter = 1200 }) {
  if (!unlocked || !s().sfx) return;
  const t0 = ctx.currentTime + delay;
  const frames = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = filter;
  const env = ctx.createGain();
  env.gain.value = gain;
  src.connect(lp).connect(env).connect(sfxGain);
  src.start(t0);
}

/** Named one-shots. Keep them short -- they fire constantly. */
export const SFX = {
  step:     () => blip({ type: 'triangle', from: 180, to: 140, dur: 0.05, gain: 0.06 }),
  cursor:   () => blip({ type: 'square', from: 880, to: 880, dur: 0.04, gain: 0.12 }),
  select:   () => blip({ type: 'square', from: 660, to: 990, dur: 0.09, gain: 0.16 }),
  back:     () => blip({ type: 'square', from: 520, to: 320, dur: 0.09, gain: 0.14 }),
  type:     () => blip({ type: 'square', from: 1200, to: 1200, dur: 0.03, gain: 0.09 }),
  correct:  () => { blip({ type: 'square', from: 784, to: 784, dur: 0.07, gain: 0.2 });
                    blip({ type: 'square', from: 1175, to: 1175, dur: 0.11, gain: 0.18, delay: 0.07 }); },
  wrong:    () => { blip({ type: 'sawtooth', from: 220, to: 110, dur: 0.22, gain: 0.22 }); noise({ dur: 0.12, gain: 0.1 }); },
  hit:      () => { noise({ dur: 0.1, gain: 0.25, filter: 2400 });
                    blip({ type: 'square', from: 320, to: 180, dur: 0.1, gain: 0.18 }); },
  hurt:     () => { blip({ type: 'sawtooth', from: 300, to: 90, dur: 0.3, gain: 0.28 }); noise({ dur: 0.2, gain: 0.16, filter: 900 }); },
  pickup:   () => { blip({ type: 'square', from: 523, to: 523, dur: 0.06, gain: 0.18 });
                    blip({ type: 'square', from: 659, to: 659, dur: 0.06, gain: 0.18, delay: 0.06 });
                    blip({ type: 'square', from: 880, to: 880, dur: 0.14, gain: 0.2, delay: 0.12 }); },
  gate:     () => { blip({ type: 'triangle', from: 140, to: 420, dur: 0.5, gain: 0.24 }); noise({ dur: 0.5, gain: 0.08, filter: 600 }); },
  levelUp:  () => [523, 659, 784, 1047].forEach((f, i) =>
                    blip({ type: 'square', from: f, to: f, dur: 0.14, gain: 0.2, delay: i * 0.1 })),
  victory:  () => [659, 784, 988, 1319, 988, 1319].forEach((f, i) =>
                    blip({ type: 'square', from: f, to: f, dur: 0.16, gain: 0.2, delay: i * 0.13 })),
  death:    () => [440, 349, 262, 175].forEach((f, i) =>
                    blip({ type: 'sawtooth', from: f, to: f * 0.9, dur: 0.32, gain: 0.24, delay: i * 0.22 })),
  boss:     () => { blip({ type: 'sawtooth', from: 110, to: 55, dur: 0.9, gain: 0.3 }); noise({ dur: 0.9, gain: 0.14, filter: 500 }); },
};

export function sfx(name) {
  if (!unlocked) return;
  const fn = SFX[name];
  if (fn) fn();
}

// --- Music ----------------------------------------------------------------

const N = (name) => {
  // note name -> frequency, e.g. 'A4', 'C#5', or '-' for a rest
  if (name === '-') return 0;
  const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!m) return 0;
  let n = semis[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const octave = Number(m[3]);
  return 440 * Math.pow(2, (n - 9) / 12 + (octave - 4));
};

/**
 * Themes are [lead, bass] note lists. Everything is pentatonic, which is why
 * even these four-bar loops sound vaguely like somewhere with mountains.
 */
export const THEMES = {
  title:   { bpm: 96,  lead: 'D4 - F4 G4 A4 - G4 F4 D4 - C4 D4 F4 - - -'.split(' '),
                       bass: 'D2 - - - A2 - - - F2 - - - G2 - - -'.split(' ') },
  harbor:  { bpm: 104, lead: 'A4 C5 D5 - E5 D5 C5 A4 G4 A4 C5 - D5 - - -'.split(' '),
                       bass: 'A2 - E2 - F2 - C2 - G2 - D2 - A2 - - -'.split(' ') },
  terrace: { bpm: 112, lead: 'G4 A4 C5 D5 E5 D5 C5 A4 G4 - E4 G4 A4 - - -'.split(' '),
                       bass: 'G2 - D2 - C2 - G2 - E2 - B2 - G2 - - -'.split(' ') },
  kiln:    { bpm: 100, lead: 'E4 G4 A4 B4 - A4 G4 E4 D4 E4 G4 - A4 - - -'.split(' '),
                       bass: 'E2 - B2 - C3 - G2 - A2 - E2 - B2 - - -'.split(' ') },
  pagoda:  { bpm: 108, lead: 'C5 D5 E5 G5 A5 G5 E5 D5 C5 - A4 C5 D5 - - -'.split(' '),
                       bass: 'C3 - G2 - A2 - E2 - F2 - C3 - G2 - - -'.split(' ') },
  ruins:   { bpm: 92,  lead: 'D4 F4 G4 - A4 - G4 F4 D4 C4 D4 - F4 - - -'.split(' '),
                       bass: 'D2 - A2 - Bb2 - F2 - G2 - D2 - A2 - - -'.split(' ') },
  salt:    { bpm: 118, lead: 'A4 B4 D5 E5 - D5 B4 A4 F#4 A4 B4 - D5 - - -'.split(' '),
                       bass: 'A2 - E2 - D2 - A2 - F#2 - C#3 - A2 - - -'.split(' ') },
  heights: { bpm: 88,  lead: 'G4 - B4 D5 - E5 D5 B4 G4 - D4 G4 - - - -'.split(' '),
                       bass: 'G2 - D3 - E2 - B2 - C3 - G2 - D3 - - -'.split(' ') },
  cistern: { bpm: 84,  lead: 'F4 A4 C5 - D5 C5 A4 F4 E4 F4 A4 - C5 - - -'.split(' '),
                       bass: 'F2 - C3 - D2 - A2 - Bb2 - F2 - C3 - - -'.split(' ') },
  temple:  { bpm: 76,  lead: 'C5 - E5 - G5 - E5 C5 D5 - B4 - C5 - - -'.split(' '),
                       bass: 'C3 - - - G2 - - - A2 - - - F2 - - -'.split(' ') },
  lexicon: { bpm: 132, lead: 'A4 C5 E5 A5 G5 E5 C5 A4 F4 A4 C5 F5 E5 C5 A4 -'.split(' '),
                       bass: 'A2 A2 E2 E2 F2 F2 C3 C3 G2 G2 D3 D3 A2 A2 E2 -'.split(' ') },
  battle:  { bpm: 148, lead: 'E4 E4 G4 A4 E4 E4 A4 B4 E4 E4 G4 A4 D5 C5 B4 -'.split(' '),
                       bass: 'E2 E2 E2 E2 A2 A2 A2 A2 C3 C3 C3 C3 B2 B2 B2 B2'.split(' ') },
  boss:    { bpm: 160, lead: 'D4 D4 F4 D4 G4 F4 D4 C4 D4 D4 F4 A4 G4 F4 E4 -'.split(' '),
                       bass: 'D2 D2 D2 D2 F2 F2 F2 F2 G2 G2 G2 G2 A2 A2 A2 A2'.split(' ') },
  victory: { bpm: 120, lead: 'C5 E5 G5 C6 - G5 C6 - - - - - - - - -'.split(' '),
                       bass: 'C3 - G2 - C3 - - - - - - - - - - -'.split(' ') },
};

let musicTimer = null;
let musicStep = 0;
let currentTheme = null;

function playStep(theme) {
  if (!unlocked || !s().music) return;
  const i = musicStep % theme.lead.length;
  const lead = N(theme.lead[i]);
  const bass = N(theme.bass[i % theme.bass.length]);
  const beat = 60 / theme.bpm / 2;
  if (lead) {
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = lead;
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(0.16, t0 + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + beat * 0.9);
    osc.connect(env).connect(musicGain);
    osc.start(t0); osc.stop(t0 + beat);
  }
  if (bass) {
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = bass;
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(0.22, t0 + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + beat * 1.4);
    osc.connect(env).connect(musicGain);
    osc.start(t0); osc.stop(t0 + beat * 1.5);
  }
  musicStep += 1;
}

export function playMusic(themeName) {
  if (!THEMES[themeName]) return;
  if (currentTheme === themeName && musicTimer) return;
  stopMusic();
  currentTheme = themeName;
  if (!unlocked || !s().music) return;
  const theme = THEMES[themeName];
  musicStep = 0;
  const interval = (60 / theme.bpm / 2) * 1000;
  playStep(theme);
  musicTimer = setInterval(() => playStep(theme), interval);
}

export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}

/** Restart whatever theme was last requested (after a settings change). */
export function refreshMusic() {
  const theme = currentTheme;
  stopMusic();
  currentTheme = null;
  if (theme) playMusic(theme);
}

export function currentMusic() { return currentTheme; }

// --- Speech ---------------------------------------------------------------

let voice = null;
let voicesReady = false;

function pickVoice() {
  if (typeof speechSynthesis === 'undefined') return null;
  const voices = speechSynthesis.getVoices();
  if (!voices.length) return null;
  voicesReady = true;
  const score = (v) => {
    const lang = (v.lang || '').toLowerCase().replace('_', '-');
    if (lang === 'zh-tw') return 5;
    if (lang.startsWith('zh-han') || lang === 'zh-hant') return 4;
    if (lang === 'zh-hk') return 2;
    if (lang.startsWith('zh')) return 3;
    return 0;
  };
  const best = voices.map((v) => ({ v, s: score(v) })).sort((a, b) => b.s - a.s)[0];
  return best && best.s > 0 ? best.v : null;
}

export function initSpeech() {
  if (typeof speechSynthesis === 'undefined') return;
  voice = pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', () => { voice = pickVoice(); });
}

export function hasSpeech() {
  if (typeof speechSynthesis === 'undefined') return false;
  if (!voicesReady) voice = pickVoice();
  return !!voice;
}

/** Speak Mandarin text. Silently does nothing when no zh voice is installed. */
export function speak(text, { rate } = {}) {
  if (!s().speech || typeof speechSynthesis === 'undefined' || !text) return false;
  if (!voice) voice = pickVoice();
  if (!voice) return false;
  try {
    speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.voice = voice;
    utt.lang = voice.lang || 'zh-TW';
    utt.rate = rate ?? s().speechRate ?? 0.85;
    speechSynthesis.speak(utt);
    return true;
  } catch {
    return false;
  }
}
