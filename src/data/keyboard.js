/**
 * The standard Taiwanese ("Dai Chien" / 大千) zhuyin keyboard layout.
 *
 * This is the layout printed on every keyboard sold in Taiwan and the default
 * in Windows/macOS Chinese (Traditional) input. Learning it is the point of
 * the game, so the on-screen keyboard mirrors a real one exactly, including
 * the keys that carry no rune.
 */

import { BY_KEY, TONE_BY_KEY } from './zhuyin.js';

/**
 * Physical rows. Each cell is `[key, latinLabel]`. Runes are looked up from
 * zhuyin.js so the two files can never drift apart.
 */
export const ROWS = [
  [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'],
   ['7', '7'], ['8', '8'], ['9', '9'], ['0', '0'], ['-', '-']],
  [['q', 'Q'], ['w', 'W'], ['e', 'E'], ['r', 'R'], ['t', 'T'], ['y', 'Y'],
   ['u', 'U'], ['i', 'I'], ['o', 'O'], ['p', 'P']],
  [['a', 'A'], ['s', 'S'], ['d', 'D'], ['f', 'F'], ['g', 'G'], ['h', 'H'],
   ['j', 'J'], ['k', 'K'], ['l', 'L'], [';', ';']],
  [['z', 'Z'], ['x', 'X'], ['c', 'C'], ['v', 'V'], ['b', 'B'], ['n', 'N'],
   ['m', 'M'], [',', ','], ['.', '.'], ['/', '/']],
];

/** Row indentation in half-key units, so the board looks like a real one. */
export const ROW_OFFSETS = [0, 0.5, 0.75, 1.25];

/**
 * What sits on a key: a rune, a tone, or nothing.
 * @returns {{kind:'symbol'|'tone'|'blank', glyph?:string, tone?:number, label:string}}
 */
export function keyContent(key) {
  const symbol = BY_KEY.get(key);
  if (symbol) return { kind: 'symbol', glyph: symbol.glyph, label: symbol.glyph };
  const tone = TONE_BY_KEY.get(key);
  if (tone) return { kind: 'tone', tone: tone.number, label: tone.display || 'ˉ' };
  return { kind: 'blank', label: '' };
}

/** Rune id carried by a key, or null. Tones come back as `'tone2'` etc. */
export function runeIdForKey(key) {
  const symbol = BY_KEY.get(key);
  if (symbol) return symbol.glyph;
  const tone = TONE_BY_KEY.get(key);
  if (tone) return `tone${tone.number}`;
  return null;
}

/**
 * Normalize a KeyboardEvent into the layout's key id.
 *
 * We deliberately read `event.code` for the alphanumerics so the game works
 * for players on Dvorak/Colemak/AZERTY hardware: the lesson is *where the rune
 * sits on a Taiwanese board*, which is a physical position, not a character.
 * `event.key` is the fallback when `code` is unavailable or unrecognized.
 */
export function normalizeKey(event) {
  const code = event.code || '';
  if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  switch (code) {
    case 'Minus': return '-';
    case 'Semicolon': return ';';
    case 'Comma': return ',';
    case 'Period': return '.';
    case 'Slash': return '/';
    case 'Space': return ' ';
    default: break;
  }
  const k = (event.key || '').toLowerCase();
  if (k === ' ' || k === 'spacebar') return ' ';
  if (k.length === 1 && '1234567890-;,./abcdefghijklmnopqrstuvwxyz'.includes(k)) return k;
  return null;
}

/** Every key that carries something, in reading order. */
export const LIVE_KEYS = ROWS.flat()
  .map(([key]) => key)
  .filter((key) => keyContent(key).kind !== 'blank');
