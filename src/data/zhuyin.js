/**
 * The 37 zhuyin (bopomofo) symbols plus the five tones.
 *
 * Every entry is the single source of truth for one rune in the game: how it
 * looks, how it sounds, which physical key produces it on a Taiwanese
 * keyboard, where it came from historically, and which zone introduces it.
 *
 * Field reference lives in docs/DATA.md. Nothing here is generated -- if you
 * change a `key`, change src/data/keyboard.js too (tests/keyboard.test.js
 * enforces that the two agree).
 */

/** @typedef {'initial'|'medial'|'final'} RuneClass */

export const SYMBOLS = [
  // ---- Initials: labials (keyboard column 1 / q / a / z) -------------------
  {
    glyph: 'ㄅ', key: '1', pinyin: 'b', ipa: 'p', cls: 'initial', family: 'labial',
    name: 'bo', sound: 'b as in "bay" (unaspirated p)',
    origin: { char: '勹', reading: 'bāo', meaning: 'to wrap' },
    mnemonic: 'A wrapped bundle with a hook -- the top of 包.',
    zone: 1,
  },
  {
    glyph: 'ㄆ', key: 'q', pinyin: 'p', ipa: 'pʰ', cls: 'initial', family: 'labial',
    name: 'po', sound: 'p as in "pay", with a puff of air',
    origin: { char: '攵', reading: 'pū', meaning: 'to tap, to strike' },
    mnemonic: 'ㄅ with its lid blown off by the puff of air.',
    zone: 1,
  },
  {
    glyph: 'ㄇ', key: 'a', pinyin: 'm', ipa: 'm', cls: 'initial', family: 'labial',
    name: 'mo', sound: 'm as in "may"',
    origin: { char: '冂', reading: 'mì', meaning: 'to cover' },
    mnemonic: 'A doorway, or the two humps of a lower-case m squared off.',
    zone: 1,
  },
  {
    glyph: 'ㄈ', key: 'z', pinyin: 'f', ipa: 'f', cls: 'initial', family: 'labial',
    name: 'fo', sound: 'f as in "fair"',
    origin: { char: '匚', reading: 'fāng', meaning: 'a box on its side' },
    mnemonic: 'An open box -- air escapes through the gap, like f.',
    zone: 1,
  },

  // ---- Initials: alveolars (2 / w / s / x) --------------------------------
  {
    glyph: 'ㄉ', key: '2', pinyin: 'd', ipa: 't', cls: 'initial', family: 'alveolar',
    name: 'de', sound: 'd as in "day" (unaspirated t)',
    origin: { char: '刀', reading: 'dāo', meaning: 'knife' },
    mnemonic: 'A knife blade with a handle.',
    zone: 2,
  },
  {
    glyph: 'ㄊ', key: 'w', pinyin: 't', ipa: 'tʰ', cls: 'initial', family: 'alveolar',
    name: 'te', sound: 't as in "tale", with a puff of air',
    origin: { char: '𠫓', reading: 'tū', meaning: 'a child, upside down' },
    mnemonic: 'A capital T wearing a hat.',
    zone: 2,
  },
  {
    glyph: 'ㄋ', key: 's', pinyin: 'n', ipa: 'n', cls: 'initial', family: 'alveolar',
    name: 'ne', sound: 'n as in "nay"',
    origin: { char: '乃', reading: 'nǎi', meaning: 'thereupon' },
    mnemonic: 'A stooped n leaning forward.',
    zone: 2,
  },
  {
    glyph: 'ㄌ', key: 'x', pinyin: 'l', ipa: 'l', cls: 'initial', family: 'alveolar',
    name: 'le', sound: 'l as in "lay"',
    origin: { char: '力', reading: 'lì', meaning: 'strength' },
    mnemonic: 'An arm flexing -- strength, 力.',
    zone: 2,
  },

  // ---- Initials: velars (e / d / c) ---------------------------------------
  {
    glyph: 'ㄍ', key: 'e', pinyin: 'g', ipa: 'k', cls: 'initial', family: 'velar',
    name: 'ge', sound: 'g as in "gay" (unaspirated k)',
    origin: { char: '巜', reading: 'guì', meaning: 'a drainage ditch' },
    mnemonic: 'Two little ditches stacked -- water finds the throat.',
    zone: 3,
  },
  {
    glyph: 'ㄎ', key: 'd', pinyin: 'k', ipa: 'kʰ', cls: 'initial', family: 'velar',
    name: 'ke', sound: 'k as in "cave", with a puff of air',
    origin: { char: '丂', reading: 'kǎo', meaning: 'breath held back' },
    mnemonic: 'A key shape -- k for key.',
    zone: 3,
  },
  {
    glyph: 'ㄏ', key: 'c', pinyin: 'h', ipa: 'x', cls: 'initial', family: 'velar',
    name: 'he', sound: 'h as in "hay", scraped further back in the throat',
    origin: { char: '厂', reading: 'hǎn', meaning: 'cliff, shelter' },
    mnemonic: 'A cliff overhang -- shout under it and hear the h.',
    zone: 3,
  },

  // ---- Initials: palatals (r / f / v) -------------------------------------
  {
    glyph: 'ㄐ', key: 'r', pinyin: 'j', ipa: 'tɕ', cls: 'initial', family: 'palatal',
    name: 'ji', sound: 'j as in "jeep", tongue flat against the palate',
    origin: { char: '丩', reading: 'jiū', meaning: 'to entwine' },
    mnemonic: 'Two vines twisting together.',
    zone: 4,
  },
  {
    glyph: 'ㄑ', key: 'f', pinyin: 'q', ipa: 'tɕʰ', cls: 'initial', family: 'palatal',
    name: 'qi', sound: 'ch as in "cheap", but thin and airy',
    origin: { char: '〈', reading: 'quǎn', meaning: 'a small stream' },
    mnemonic: 'A narrow stream -- the air squeezes through.',
    zone: 4,
  },
  {
    glyph: 'ㄒ', key: 'v', pinyin: 'x', ipa: 'ɕ', cls: 'initial', family: 'palatal',
    name: 'xi', sound: 'sh as in "sheep", but thin -- smile while you say it',
    origin: { char: '丅', reading: 'xià', meaning: 'below (archaic 下)' },
    mnemonic: 'An upside-down T -- the old way of writing "down".',
    zone: 4,
  },

  // ---- Initials: retroflex (5 / t / g / b) --------------------------------
  {
    glyph: 'ㄓ', key: '5', pinyin: 'zh', ipa: 'ʈʂ', cls: 'initial', family: 'retroflex',
    name: 'zhi', sound: 'j as in "jar" with the tongue curled back',
    origin: { char: '㞢', reading: 'zhī', meaning: 'to go (archaic 之)' },
    mnemonic: 'A sprout pushing up -- the tongue tip curls the same way.',
    zone: 5,
  },
  {
    glyph: 'ㄔ', key: 't', pinyin: 'ch', ipa: 'ʈʂʰ', cls: 'initial', family: 'retroflex',
    name: 'chi', sound: 'ch as in "char" with the tongue curled back',
    origin: { char: '彳', reading: 'chì', meaning: 'a small step' },
    mnemonic: 'A walking figure taking a step.',
    zone: 5,
  },
  {
    glyph: 'ㄕ', key: 'g', pinyin: 'sh', ipa: 'ʂ', cls: 'initial', family: 'retroflex',
    name: 'shi', sound: 'sh as in "shard" with the tongue curled back',
    origin: { char: '尸', reading: 'shī', meaning: 'a reclining body' },
    mnemonic: 'A figure lying down -- tongue lies back too.',
    zone: 5,
  },
  {
    glyph: 'ㄖ', key: 'b', pinyin: 'r', ipa: 'ʐ', cls: 'initial', family: 'retroflex',
    name: 'ri', sound: 'like the "s" in "measure" plus an American r',
    origin: { char: '日', reading: 'rì', meaning: 'sun, day' },
    mnemonic: 'The sun 日 squared off.',
    zone: 5,
  },

  // ---- Initials: sibilants (y / h / n) ------------------------------------
  {
    glyph: 'ㄗ', key: 'y', pinyin: 'z', ipa: 'ts', cls: 'initial', family: 'sibilant',
    name: 'zi', sound: 'ds as in "beds"',
    origin: { char: '卩', reading: 'jié', meaning: 'a tally, from 節' },
    mnemonic: 'A kneeling figure -- flat tongue, flat sound.',
    zone: 6,
  },
  {
    glyph: 'ㄘ', key: 'h', pinyin: 'c', ipa: 'tsʰ', cls: 'initial', family: 'sibilant',
    name: 'ci', sound: 'ts as in "cats", with a strong puff',
    origin: { char: '𠀁', reading: 'cī', meaning: 'seven (archaic 七)' },
    mnemonic: 'A seven lying on its back.',
    zone: 6,
  },
  {
    glyph: 'ㄙ', key: 'n', pinyin: 's', ipa: 's', cls: 'initial', family: 'sibilant',
    name: 'si', sound: 's as in "say"',
    origin: { char: '厶', reading: 'sī', meaning: 'private, from 私' },
    mnemonic: 'A closed loop keeping a secret.',
    zone: 6,
  },

  // ---- Medials (u / j / m) -------------------------------------------------
  {
    glyph: 'ㄧ', key: 'u', pinyin: 'i', standalone: 'yi', ipa: 'i', cls: 'medial', family: 'medial',
    name: 'i', sound: 'ee as in "see"',
    origin: { char: '一', reading: 'yī', meaning: 'one' },
    mnemonic: 'The number one. Written vertically inside a syllable.',
    zone: 4,
  },
  {
    glyph: 'ㄨ', key: 'j', pinyin: 'u', standalone: 'wu', ipa: 'u', cls: 'medial', family: 'medial',
    name: 'u', sound: 'oo as in "food"',
    origin: { char: '㐅', reading: 'wǔ', meaning: 'five (archaic 五)' },
    mnemonic: 'An X -- five fingers crossed.',
    zone: 7,
  },
  {
    glyph: 'ㄩ', key: 'm', pinyin: 'ü', standalone: 'yu', ipa: 'y', cls: 'medial', family: 'medial',
    name: 'ü', sound: 'say "ee", then round your lips like "oo"',
    origin: { char: '凵', reading: 'qū', meaning: 'an open vessel' },
    mnemonic: 'A cup -- your rounded lips hold the sound.',
    zone: 8,
  },

  // ---- Simple finals (8 / i / k / ,) --------------------------------------
  {
    glyph: 'ㄚ', key: '8', pinyin: 'a', ipa: 'a', cls: 'final', family: 'vowel',
    name: 'a', sound: 'ah as in "father"',
    origin: { char: '丫', reading: 'yā', meaning: 'a forked branch' },
    mnemonic: 'A forked branch -- your jaw drops wide open.',
    zone: 1,
  },
  {
    glyph: 'ㄛ', key: 'i', pinyin: 'o', ipa: 'o', cls: 'final', family: 'vowel',
    name: 'o', sound: 'aw as in "law", lips rounded',
    origin: { char: '𠀀', reading: 'hē', meaning: 'to exhale (archaic 呵)' },
    mnemonic: 'A breath curling out of the mouth.',
    zone: 2,
  },
  {
    glyph: 'ㄜ', key: 'k', pinyin: 'e', ipa: 'ɤ', cls: 'final', family: 'vowel',
    name: 'e', sound: 'uh as in "duh", pulled back in the throat',
    origin: { char: 'ㄛ', reading: 'o', meaning: 'ㄛ with an extra stroke' },
    mnemonic: 'ㄛ wearing a little flag -- the unrounded cousin.',
    zone: 2,
  },
  {
    glyph: 'ㄝ', key: ',', pinyin: 'ê', ipa: 'e', cls: 'final', family: 'vowel',
    name: 'ê', sound: 'eh as in "bed"',
    origin: { char: '也', reading: 'yě', meaning: 'also' },
    mnemonic: 'Rarely alone -- it lives inside ㄧㄝ and ㄩㄝ.',
    zone: 8,
  },

  // ---- Compound finals (9 / o / l / .) ------------------------------------
  {
    glyph: 'ㄞ', key: '9', pinyin: 'ai', ipa: 'ai', cls: 'final', family: 'diphthong',
    name: 'ai', sound: 'eye -- exactly the English word',
    origin: { char: '亥', reading: 'hài', meaning: 'the last earthly branch' },
    mnemonic: 'ㄚ sliding up into ㄧ.',
    zone: 3,
  },
  {
    glyph: 'ㄟ', key: 'o', pinyin: 'ei', ipa: 'ei', cls: 'final', family: 'diphthong',
    name: 'ei', sound: 'ay as in "eight"',
    origin: { char: '乁', reading: 'yí', meaning: 'to move (archaic 移)' },
    mnemonic: 'A little wave -- the sound rises and settles.',
    zone: 3,
  },
  {
    glyph: 'ㄠ', key: 'l', pinyin: 'ao', ipa: 'au', cls: 'final', family: 'diphthong',
    name: 'ao', sound: 'ow as in "cow"',
    origin: { char: '幺', reading: 'yāo', meaning: 'tiny, a coil of silk' },
    mnemonic: 'A coil of thread winding down.',
    zone: 5,
  },
  {
    glyph: 'ㄡ', key: '.', pinyin: 'ou', ipa: 'ou', cls: 'final', family: 'diphthong',
    name: 'ou', sound: 'oh as in "go"',
    origin: { char: '又', reading: 'yòu', meaning: 'again, a right hand' },
    mnemonic: 'A hand 又 -- reach out and round your lips.',
    zone: 5,
  },

  // ---- Nasal finals (0 / p / ; / /) ---------------------------------------
  {
    glyph: 'ㄢ', key: '0', pinyin: 'an', ipa: 'an', cls: 'final', family: 'nasal',
    name: 'an', sound: 'ahn -- ㄚ closed with the tongue tip',
    origin: { char: '𢎘', reading: 'hàn', meaning: 'to blossom' },
    mnemonic: 'ㄋ tipped over: the n is hiding in the tail.',
    zone: 6,
  },
  {
    glyph: 'ㄣ', key: 'p', pinyin: 'en', ipa: 'ən', cls: 'final', family: 'nasal',
    name: 'en', sound: 'un as in "sun"',
    origin: { char: '𠃉', reading: 'yǐn', meaning: 'hidden' },
    mnemonic: 'ㄢ with its roof taken off -- a smaller mouth.',
    zone: 6,
  },
  {
    glyph: 'ㄤ', key: ';', pinyin: 'ang', ipa: 'aŋ', cls: 'final', family: 'nasal',
    name: 'ang', sound: 'ahng -- ㄚ closed at the back of the throat',
    origin: { char: '尢', reading: 'wāng', meaning: 'lame, bent' },
    mnemonic: 'ㄢ with a long tail -- the sound rings on.',
    zone: 7,
  },
  {
    glyph: 'ㄥ', key: '/', pinyin: 'eng', ipa: 'əŋ', cls: 'final', family: 'nasal',
    name: 'eng', sound: 'ung as in "sung"',
    origin: { char: '𠃋', reading: 'gōng', meaning: 'an upper arm (肱)' },
    mnemonic: 'A bent arm -- the hum resonates in the chest.',
    zone: 7,
  },
  {
    glyph: 'ㄦ', key: '-', pinyin: 'er', ipa: 'ɚ', cls: 'final', family: 'nasal',
    name: 'er', sound: 'ar as in American "are"',
    origin: { char: '儿', reading: 'ér', meaning: 'child, the legs of 兒' },
    mnemonic: 'A pair of legs walking off with a curled tongue.',
    zone: 7,
  },
];

/**
 * The five tones. `key` is the physical key on a Taiwanese keyboard; tone 1
 * has no written mark and is committed with the space bar.
 */
export const TONES = [
  { number: 1, mark: 'ˉ', display: '', key: ' ', keyLabel: 'Space', name: 'high level',
    contour: '˥˥', hint: 'Flat and high, like holding a note.', example: '媽 mā' },
  { number: 2, mark: 'ˊ', display: 'ˊ', key: '6', keyLabel: '6', name: 'rising',
    contour: '˧˥', hint: 'Rises, like asking "huh?"', example: '麻 má' },
  { number: 3, mark: 'ˇ', display: 'ˇ', key: '3', keyLabel: '3', name: 'dipping',
    contour: '˨˩˦', hint: 'Dips low, then comes back up.', example: '馬 mǎ' },
  { number: 4, mark: 'ˋ', display: 'ˋ', key: '4', keyLabel: '4', name: 'falling',
    contour: '˥˩', hint: 'Drops sharply, like a command.', example: '罵 mà' },
  { number: 5, mark: '˙', display: '˙', key: '7', keyLabel: '7', name: 'neutral',
    contour: '', hint: 'Short, light, unstressed.', example: '嗎 ma' },
];

// --- Derived lookups ------------------------------------------------------

/** @type {Map<string, typeof SYMBOLS[number]>} glyph -> symbol */
export const BY_GLYPH = new Map(SYMBOLS.map((s) => [s.glyph, s]));

/** @type {Map<string, typeof SYMBOLS[number]>} keyboard key -> symbol */
export const BY_KEY = new Map(SYMBOLS.map((s) => [s.key, s]));

/** @type {Map<number, typeof TONES[number]>} tone number -> tone */
export const TONE_BY_NUMBER = new Map(TONES.map((t) => [t.number, t]));

/** @type {Map<string, typeof TONES[number]>} tone key -> tone */
export const TONE_BY_KEY = new Map(TONES.map((t) => [t.key, t]));

export const INITIALS = SYMBOLS.filter((s) => s.cls === 'initial');
export const MEDIALS = SYMBOLS.filter((s) => s.cls === 'medial');
export const FINALS = SYMBOLS.filter((s) => s.cls === 'final');

/** Every rune id the game can track: 37 symbols + 5 tones. */
export const ALL_RUNE_IDS = [
  ...SYMBOLS.map((s) => s.glyph),
  ...TONES.map((t) => `tone${t.number}`),
];

/** Look up a symbol or tone by rune id (`'ㄅ'` or `'tone3'`). */
export function runeById(id) {
  if (BY_GLYPH.has(id)) return BY_GLYPH.get(id);
  const m = /^tone([1-5])$/.exec(id);
  if (m) return TONE_BY_NUMBER.get(Number(m[1]));
  return null;
}

/** The physical key that produces a rune id. */
export function runeKey(id) {
  const rune = runeById(id);
  return rune ? rune.key : null;
}
