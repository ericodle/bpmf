/**
 * Zones: the ten islands of the campaign.
 *
 * MAP FORMAT
 * ----------
 * Each map is an array of equal-length strings, 24 wide by 16 tall. Terrain is
 * punctuation (plus `T` for a tree); every letter and digit is an *entity
 * marker* resolved through the zone's `legend`. When the map loads, a marker
 * tile is replaced by the zone's `base` terrain and an entity is spawned there.
 *
 *   Terrain   . dirt   , grass   _ sand    = plank    " reeds   * flowers
 *             # wall   T tree    ~ water   ^ crag     % rubble  o pillar
 *
 * A zone is a REGION: a hub you walk around, with one village entrance per
 * rune it teaches. You do not pick runes up off the ground -- you go to the
 * village that keeps one, learn it from the people who live there, and prove
 * it at their shrine. See src/data/villages.js.
 *
 * tests/worlds.test.js enforces: rectangular maps, exactly one spawn, a
 * reachable portal, every legend marker used, every rune of the zone placed.
 */

import { SYMBOLS } from './zhuyin.js';

export const MAP_W = 24;
export const MAP_H = 16;

/** Terrain that blocks movement. Everything else is walkable. */
export const SOLID_TILES = new Set(['#', 'T', '~', '^', '%', 'o']);

/**
 * Foe archetypes. `challenge` picks which drill the battle uses; `hp` is how
 * many correct answers it takes to win at base damage.
 */
export const FOE_TYPES = {
  mute:   { name: 'Mute',          sprite: 'mute',   hp: 3, atk: 1, timer: 6000, challenge: 'key',
            blurb: 'Wears stolen runes like fishhooks. Strike the key it hides on.' },
  echo:   { name: 'Echo',          sprite: 'echo',   hp: 3, atk: 1, timer: 6500, challenge: 'sound',
            blurb: 'Repeats a sound with no shape. Give it back its shape.' },
  scribe: { name: 'Hollow Scribe', sprite: 'scribe', hp: 3, atk: 1, timer: 8000, challenge: 'roman',
            blurb: 'Copies runes it cannot read. Spell the sound aloud.' },
  golem:  { name: 'Word Golem',    sprite: 'golem',  hp: 2, atk: 2, timer: 12000, challenge: 'compose',
            blurb: 'Built out of a whole word. Type the word to take it apart.' },
  shade:  { name: 'Shade',         sprite: 'shade',  hp: 4, atk: 2, timer: 4200, challenge: 'key',
            blurb: 'Fast and mean. Does not wait for you to think.' },
  bell:   { name: 'Bell Spirit',   sprite: 'bell',   hp: 3, atk: 1, timer: 7000, challenge: 'tone',
            blurb: 'Holds a tone hostage. Answer with the right roof.' },
};

/** Items that can sit in chests or drop from bosses. */
export const ITEMS = {
  tea:      { name: 'Hot Tea',       icon: 'tea',      blurb: 'Restores 2 hearts.', effect: { heal: 2 } },
  ink:      { name: 'Ink Flask',     icon: 'ink',      blurb: 'One free hint in battle.', effect: { ink: 1 } },
  charm:    { name: 'Slow Charm',    icon: 'charm',    blurb: 'Adds 3 seconds to every timer in the next battle.', effect: { charm: 1 } },
  heart:    { name: 'Jade Heart',    icon: 'heart',    blurb: 'Permanently raises max HP by 1.', effect: { maxHp: 1 } },
  brush:    { name: 'Better Brush',  icon: 'brush',    blurb: 'Permanently raises brush damage by 1.', effect: { atk: 1 } },
  shard:    { name: 'Voice Shard',   icon: 'shard',    blurb: 'A piece of the Great Lexicon.', effect: { shard: 1 } },
};

const zone = (z) => z;

export const ZONES = [
  zone({
    id: 1,
    name: 'Bo Harbor',
    hanzi: 'ㄅ港',
    subtitle: 'Four lips and an open mouth',
    teaches: ['ㄅ', 'ㄆ', 'ㄇ', 'ㄈ', 'ㄚ'],
    tones: [1, 4],
    palette: 'harbor',
    foeTint: { body: '#7f8fa6', dark: '#4b586b' },
    base: '_',
    openCutscene: 'zone1_open',
    closeCutscene: 'zone1_close',
    bossCutscene: 'zone1_boss',
    reward: { xp: 60, item: 'tea' },
    map: [
      '~~~~~~~~~~~~~~~~~~~~~~~~',
      '~~~~~~~~==~~~~~~~~~~~~~~',
      '~~__________________~~~~',
      '~_@___1____S_________~~~',
      '~_______5____________,~~',
      '~_,,,,,###,,,,,,2,,,,,_~',
      '~_,,A,,#N#,,,6,,,,,,,,_~',
      '~_,,,,,#.#,,,,,,,,,B,,_~',
      '~_,TT,,,.,,,3,,,,,,,,,_~',
      '~_,,,,,,.,,,,,,,,,,TT,_~',
      '~_,,,,C,.,,,,,,4,,,,,,_~',
      '~_,,,,,,.,,,,,,,7,,,,,_~',
      '~~#######G############~~',
      '~_,,,,,,,,,,,,,,,,,,,,_~',
      '~_,,,,,,,X,,,,,,,,P,,,_~',
      '~~~~~~~~~~~~~~~~~~~~~~~~',
    ],
    legend: {
      '1': { kind: 'village', rune: 'ㄅ' },
      '2': { kind: 'village', rune: 'ㄆ' },
      '3': { kind: 'village', rune: 'ㄇ' },
      '4': { kind: 'village', rune: 'ㄈ' },
      '5': { kind: 'village', rune: 'ㄚ' },
      '6': { kind: 'village', rune: 'tone1' },
      '7': { kind: 'village', rune: 'tone4' },
      A: { kind: 'foe', foe: 'mute' },
      B: { kind: 'foe', foe: 'mute' },
      C: { kind: 'chest', item: 'ink' },
      N: { kind: 'npc', speaker: 'ink', lines: [
        'Runes hum when you are close. Walk onto one and it will tell you its name.',
        'Then hit the key it lives on. ㄅ is the 1 key. ㄆ is Q. ㄇ is A. ㄈ is Z.',
        'One column of the board, top to bottom. The whole alphabet is laid out like that.',
      ] },
      S: { kind: 'sign', text: 'BO HARBOR -- please speak quietly. (Nobody here can speak at all.)' },
      G: { kind: 'gate', prompt: 'The harbor gate is carved with one rune.', challenge: 'gateKey' },
      X: { kind: 'boss', boss: 'harborMute' },
      P: { kind: 'portal' },
    },
  }),

  zone({
    id: 2,
    name: 'Knife Terrace',
    hanzi: 'ㄉ台',
    subtitle: 'Tongue runes, and the four roofs',
    teaches: ['ㄉ', 'ㄊ', 'ㄋ', 'ㄌ', 'ㄛ', 'ㄜ'],
    tones: [2, 3],
    palette: 'terrace',
    foeTint: { body: '#8a7a5c', dark: '#5b4d3a' },
    base: ',',
    openCutscene: 'zone2_open',
    closeCutscene: 'zone2_close',
    reward: { xp: 90, item: 'heart' },
    map: [
      'TTTTTTTTTTTTTTTTTTTTTTTT',
      'T,,,,,,,,,,,,,,,,,,,,,,T',
      'T,@,,1,,,,,,,,,,2,,,,,,T',
      'T,,,,,,,####,,,,,,,,,,,T',
      'T,,,,,,,#NS#,,,,,,,A,,,T',
      'T,,,3,,,#..#,,,,,,7,,,,T',
      'T,,,,,,,,..,,,,,,,,,,,,T',
      'T,,,,,,,,..,,,,4,,,,,,,T',
      'T,,B,,,,,..,,,,,,,,,,,,T',
      'T,,,,,,,,..,,,,,,,,5,,,T',
      'T,,,,,,,,..,,,C,,,,8,,,T',
      'T,,,,6,,,..,,,,,,,,D,,,T',
      'T########G#############T',
      'T,,,,,,,,,,,,,,,,,,,,,,T',
      'T,,,,,,,,,X,,,,,,,,P,,,T',
      'TTTTTTTTTTTTTTTTTTTTTTTT',
    ],
    legend: {
      '1': { kind: 'village', rune: 'ㄉ' },
      '2': { kind: 'village', rune: 'ㄊ' },
      '3': { kind: 'village', rune: 'ㄋ' },
      '4': { kind: 'village', rune: 'ㄌ' },
      '5': { kind: 'village', rune: 'ㄛ' },
      '6': { kind: 'village', rune: 'ㄜ' },
      '7': { kind: 'village', rune: 'tone2' },
      '8': { kind: 'village', rune: 'tone3' },
      A: { kind: 'foe', foe: 'mute' },
      B: { kind: 'foe', foe: 'scribe' },
      C: { kind: 'chest', item: 'charm' },
      D: { kind: 'foe', foe: 'bell' },
      N: { kind: 'npc', speaker: 'zhu', lines: [
        'A syllable is a house. The runes are the rooms; the tone is the roof.',
        'Type the rooms first, then the roof: ㄇ, ㄚ, then 3 for the dipping tone.',
        'Tone one has no mark at all. You commit it with the space bar.',
      ] },
      S: { kind: 'sign', text: 'ㄛ rounds the lips. ㄜ does not. Same throat, different mouth.' },
      G: { kind: 'gate', prompt: 'The terrace gate wants a whole syllable.', challenge: 'gateWord' },
      X: { kind: 'boss', boss: 'cleaver' },
      P: { kind: 'portal' },
    },
  }),

  zone({
    id: 3,
    name: 'Cliffside Kilns',
    hanzi: 'ㄏ崖',
    subtitle: 'Runes fired in the back of the throat',
    teaches: ['ㄍ', 'ㄎ', 'ㄏ', 'ㄞ', 'ㄟ'],
    tones: [5],
    palette: 'kiln',
    foeTint: { body: '#b5744a', dark: '#7a4726' },
    base: '.',
    openCutscene: 'zone3_open',
    closeCutscene: 'zone3_close',
    reward: { xp: 120, item: 'brush' },
    map: [
      '^^^^^^^^^^^^^^^^^^^^^^^^',
      '^@.....%%......A.......^',
      '^...1..%%..............^',
      '^......%%.....%%%......^',
      '^..6...........%%......^',
      '^...%%%...2....%%...3..^',
      '^...%N%................^',
      '^...%%%.......B........^',
      '^.........%%%..........^',
      '^..4.......S...........^',
      '^..............%%%.....^',
      '^.......C......%D%..5..^',
      '^#######G##############^',
      '^......................^',
      '^........X.......P.....^',
      '^^^^^^^^^^^^^^^^^^^^^^^^',
    ],
    legend: {
      '1': { kind: 'village', rune: 'ㄍ' },
      '2': { kind: 'village', rune: 'ㄎ' },
      '3': { kind: 'village', rune: 'ㄏ' },
      '4': { kind: 'village', rune: 'ㄞ' },
      '5': { kind: 'village', rune: 'ㄟ' },
      '6': { kind: 'village', rune: 'tone5' },
      A: { kind: 'foe', foe: 'echo' },
      B: { kind: 'foe', foe: 'mute' },
      C: { kind: 'chest', item: 'tea' },
      D: { kind: 'foe', foe: 'shade' },
      N: { kind: 'npc', speaker: 'lin', lines: [
        'Rule of the road, scribe: never look down at your hands.',
        'ㄍ ㄎ ㄏ sit at E, D, C -- one column, same as ㄅㄆㄇ but two over.',
        'The whole board is columns. Learn one column, you have learned four runes.',
      ] },
      S: { kind: 'sign', text: 'KILN 4 -- ㄞ is ㄚ sliding into ㄧ. ㄟ is the small brother of ㄞ.' },
      G: { kind: 'gate', prompt: 'The kiln door is cold. It wants a word to fire it.', challenge: 'gateWord' },
      X: { kind: 'boss', boss: 'kilnWarden' },
      P: { kind: 'portal' },
    },
  }),

  zone({
    id: 4,
    name: 'Vine Pagoda',
    hanzi: 'ㄐ塔',
    subtitle: 'Three runes that never travel alone',
    teaches: ['ㄐ', 'ㄑ', 'ㄒ', 'ㄧ'],
    tones: [],
    palette: 'pagoda',
    foeTint: { body: '#6fae5a', dark: '#3f7a3c' },
    base: '.',
    openCutscene: 'zone4_open',
    closeCutscene: 'zone4_close',
    reward: { xp: 150, item: 'ink' },
    map: [
      '########################',
      '#@....o..........o.....#',
      '#.....o....1.....o.....#',
      '#..A..o..........o..B..#',
      '#.....o..........o.....#',
      '#..............2.......#',
      '#..ooooooo..ooooooo....#',
      '#..o..N..........S.o...#',
      '#..o...............o...#',
      '#..o.....3.........o.4.#',
      '#..ooooooo..ooooooo....#',
      '#........C.......D.....#',
      '#######G################',
      '#......................#',
      '#........X.......P.....#',
      '########################',
    ],
    legend: {
      '1': { kind: 'village', rune: 'ㄐ' },
      '2': { kind: 'village', rune: 'ㄑ' },
      '3': { kind: 'village', rune: 'ㄒ' },
      '4': { kind: 'village', rune: 'ㄧ' },
      A: { kind: 'foe', foe: 'scribe' },
      B: { kind: 'foe', foe: 'echo' },
      C: { kind: 'chest', item: 'ink' },
      D: { kind: 'foe', foe: 'golem' },
      N: { kind: 'npc', speaker: 'zhu', lines: [
        'ㄐ ㄑ ㄒ can only be followed by ㄧ or ㄩ. Nothing else will bond to them.',
        'So ㄐㄧㄚ is a word (家, home) but ㄐㄚ is not a sound anyone makes.',
        'ㄧ is written sideways when it stands alone in a column. Same rune, same key: U.',
      ] },
      S: { kind: 'sign', text: 'R, F, V -- one column, three palatals. ㄧ is on U, next door to them.' },
      G: { kind: 'gate', prompt: 'Vines spell a word across the stair.', challenge: 'gateWord' },
      X: { kind: 'boss', boss: 'weaver' },
      P: { kind: 'portal' },
    },
  }),

  zone({
    id: 5,
    name: 'Retroflex Ruins',
    hanzi: 'ㄓ墟',
    subtitle: 'Curl the tongue and hold it there',
    teaches: ['ㄓ', 'ㄔ', 'ㄕ', 'ㄖ', 'ㄠ', 'ㄡ'],
    tones: [],
    palette: 'ruins',
    foeTint: { body: '#9a9280', dark: '#605a4c' },
    base: '.',
    openCutscene: 'zone5_open',
    closeCutscene: 'zone5_close',
    reward: { xp: 190, item: 'heart' },
    map: [
      '%%%%%%%%%%%%%%%%%%%%%%%%',
      '%@...%......%......%...%',
      '%....%..1...%...2..%...%',
      '%..A.%......%......%...%',
      '%....%%%..%%%%%..%%%...%',
      '%......................%',
      '%..3......N.......4....%',
      '%......................%',
      '%..%%%%..%%%%%%..%%%%..%',
      '%..%..........B.....%..%',
      '%..%..5....S....6...%..%',
      '%..%.....C....D.....%..%',
      '%%%%%%%G%%%%%%%%%%%%%%%%',
      '%......................%',
      '%........X.......P.....%',
      '%%%%%%%%%%%%%%%%%%%%%%%%',
    ],
    legend: {
      '1': { kind: 'village', rune: 'ㄓ' },
      '2': { kind: 'village', rune: 'ㄔ' },
      '3': { kind: 'village', rune: 'ㄕ' },
      '4': { kind: 'village', rune: 'ㄖ' },
      '5': { kind: 'village', rune: 'ㄠ' },
      '6': { kind: 'village', rune: 'ㄡ' },
      A: { kind: 'foe', foe: 'shade' },
      B: { kind: 'foe', foe: 'golem' },
      C: { kind: 'chest', item: 'charm' },
      D: { kind: 'foe', foe: 'echo' },
      N: { kind: 'npc', speaker: 'ink', lines: [
        'ㄓ ㄔ ㄕ ㄖ live at 5, T, G, B. Yes, that is a diagonal. Sorry.',
        'They can stand alone as whole syllables: ㄕˋ is 是, "to be". No vowel needed.',
        'If your tongue is flat you are saying ㄗ ㄘ ㄙ instead. Those are next island.',
      ] },
      S: { kind: 'sign', text: 'ㄠ is "ow". ㄡ is "oh". Both end with rounded lips.' },
      G: { kind: 'gate', prompt: 'The ruin gate is sealed with a word.', challenge: 'gateWord' },
      X: { kind: 'boss', boss: 'sentinel' },
      P: { kind: 'portal' },
    },
  }),

  zone({
    id: 6,
    name: 'Salt Flats',
    hanzi: 'ㄙ灘',
    subtitle: 'Flat tongue, thin hiss',
    teaches: ['ㄗ', 'ㄘ', 'ㄙ', 'ㄢ', 'ㄣ'],
    tones: [],
    palette: 'salt',
    foeTint: { body: '#7fc4c4', dark: '#4a8a8a' },
    base: '_',
    openCutscene: 'zone6_open',
    closeCutscene: 'zone6_close',
    reward: { xp: 230, item: 'brush' },
    map: [
      '""""""""""""""""""""""""',
      '"@_____________________"',
      '"___1______A_______2___"',
      '"______"""""""_________"',
      '"_____"_______"________"',
      '"____"____N____"___B___"',
      '"____"_________"_______"',
      '"____"____3____"_______"',
      '"_____"_______"________"',
      '"______"""S""""________"',
      '"__4_______________5___"',
      '"________C_____D_______"',
      '%%%%%%%G%%%%%%%%%%%%%%%%',
      '"______________________"',
      '"________X_______P_____"',
      '""""""""""""""""""""""""',
    ],
    legend: {
      '1': { kind: 'village', rune: 'ㄗ' },
      '2': { kind: 'village', rune: 'ㄘ' },
      '3': { kind: 'village', rune: 'ㄙ' },
      '4': { kind: 'village', rune: 'ㄢ' },
      '5': { kind: 'village', rune: 'ㄣ' },
      A: { kind: 'foe', foe: 'echo' },
      B: { kind: 'foe', foe: 'shade' },
      C: { kind: 'chest', item: 'tea' },
      D: { kind: 'foe', foe: 'golem' },
      N: { kind: 'npc', speaker: 'lin', lines: [
        'ㄗ ㄘ ㄙ are at Y, H, N. One column, flat tongue, no curl.',
        'ㄢ closes at the tongue tip. ㄤ closes at the back. Get that wrong and you order the wrong dish.',
        'ㄣ is just ㄢ with a smaller mouth. Say "un" in "sun".',
      ] },
      S: { kind: 'sign', text: 'SALT ROAD -- ㄗ/ㄓ, ㄘ/ㄔ, ㄙ/ㄕ. Flat or curled. Choose carefully.' },
      G: { kind: 'gate', prompt: 'Salt has crusted a word onto the gate.', challenge: 'gateWord' },
      X: { kind: 'boss', boss: 'hiss' },
      P: { kind: 'portal' },
    },
  }),

  zone({
    id: 7,
    name: 'Nasal Heights',
    hanzi: 'ㄥ嶺',
    subtitle: 'Where the wind hums through the rock',
    teaches: ['ㄤ', 'ㄥ', 'ㄦ', 'ㄨ'],
    tones: [],
    palette: 'heights',
    foeTint: { body: '#8a93a8', dark: '#565e72' },
    base: '.',
    openCutscene: 'zone7_open',
    closeCutscene: 'zone7_close',
    reward: { xp: 270, item: 'heart' },
    map: [
      '^^^^^^^^^^^^^^^^^^^^^^^^',
      '^@....^^^.......^^^....^',
      '^......^^....A...^^....^',
      '^...1...^.........^..2.^',
      '^........^.......^.....^',
      '^^^^......^.....^......^',
      '^..^.......^^^^^....B..^',
      '^..^...N...............^',
      '^..^^^........3........^',
      '^.....^.....S..........^',
      '^..4....^^.......^^....^',
      '^....C....^^^^^^^^..D..^',
      '^^^^^^G^^^^^^^^^^^^^^^^^',
      '^......................^',
      '^........X.......P.....^',
      '^^^^^^^^^^^^^^^^^^^^^^^^',
    ],
    legend: {
      '1': { kind: 'village', rune: 'ㄤ' },
      '2': { kind: 'village', rune: 'ㄥ' },
      '3': { kind: 'village', rune: 'ㄦ' },
      '4': { kind: 'village', rune: 'ㄨ' },
      A: { kind: 'foe', foe: 'golem' },
      B: { kind: 'foe', foe: 'shade' },
      C: { kind: 'chest', item: 'ink' },
      D: { kind: 'foe', foe: 'echo' },
      N: { kind: 'npc', speaker: 'zhu', lines: [
        'ㄨ is the second medial, on J. ㄧ on U, ㄨ on J, ㄩ on M -- a column of middles.',
        'ㄦ is the only rune that is a word by itself: 二, two. It sits on the minus key.',
        'ㄤ on the semicolon, ㄥ on the slash. The nasals finish the bottom row.',
      ] },
      S: { kind: 'sign', text: 'Say "sun" then "sung". Tip of tongue, then back of tongue. ㄣ, then ㄥ.' },
      G: { kind: 'gate', prompt: 'The pass is blocked until you name it.', challenge: 'gateWord' },
      X: { kind: 'boss', boss: 'echoOfPeaks' },
      P: { kind: 'portal' },
    },
  }),

  zone({
    id: 8,
    name: 'Moon Cistern',
    hanzi: 'ㄩ井',
    subtitle: 'The last two runes, hiding in water',
    teaches: ['ㄩ', 'ㄝ'],
    tones: [],
    palette: 'cistern',
    foeTint: { body: '#6b7fc4', dark: '#3d4d8a' },
    base: '.',
    openCutscene: 'zone8_open',
    closeCutscene: 'zone8_close',
    reward: { xp: 300, item: 'brush' },
    map: [
      '########################',
      '#@.....................#',
      '#...~~~~~==~~~~~~~~~...#',
      '#..~~~~~~==~~~~~~~~~~..#',
      '#..~~~.....1......~~~..#',
      '#..~~~............~~~..#',
      '#..~~....A....B....~~..#',
      '#..~~.......N......~~..#',
      '#..~~....2......C..~~..#',
      '#..~~~............~~~..#',
      '#..~~~~....S..D..~~~~..#',
      '#...~~~~~~~==~~~~~~~...#',
      '###########G############',
      '#......................#',
      '#........X.......P.....#',
      '########################',
    ],
    legend: {
      '1': { kind: 'village', rune: 'ㄩ' },
      '2': { kind: 'village', rune: 'ㄝ' },
      A: { kind: 'foe', foe: 'golem' },
      B: { kind: 'foe', foe: 'shade' },
      C: { kind: 'chest', item: 'tea' },
      D: { kind: 'foe', foe: 'golem' },
      N: { kind: 'npc', speaker: 'ink', lines: [
        'ㄩ is on M. Say "ee", then round your lips without moving your tongue.',
        'ㄝ almost never stands alone -- it shows up in ㄧㄝ (也) and ㄩㄝ (月).',
        'After ㄐ ㄑ ㄒ, pinyin writes ü as plain u. Zhuyin never lies to you: it is still ㄩ.',
      ] },
      S: { kind: 'sign', text: 'ㄩ + ㄝ = 月, the moon. Two runes, one of the prettiest words there is.' },
      G: { kind: 'gate', prompt: 'The cistern gate reflects a word.', challenge: 'gateWord' },
      X: { kind: 'boss', boss: 'moonWarden' },
      P: { kind: 'portal' },
    },
  }),

  zone({
    id: 9,
    name: 'Tone Temple',
    hanzi: '聲寺',
    subtitle: 'Five roofs for the same house',
    teaches: [],
    tones: [],
    // The Temple hands out nothing: it drills the five tones you already carry.
    drills: [1, 2, 3, 4, 5],
    palette: 'temple',
    foeTint: { body: '#c2a878', dark: '#8a7448' },
    base: '.',
    openCutscene: 'zone9_open',
    closeCutscene: 'zone9_close',
    reward: { xp: 350, item: 'heart' },
    map: [
      '########################',
      '#@..o..............o...#',
      '#...o....1....2....o...#',
      '#...o..............o...#',
      '#...oooo......oooooo...#',
      '#......................#',
      '#...3......N......4....#',
      '#......................#',
      '#...oooooo......oooo...#',
      '#...o..............o...#',
      '#...o....5....S....o...#',
      '#...o....C....D....o...#',
      '#######G################',
      '#......................#',
      '#........X.......P.....#',
      '########################',
    ],
    legend: {
      '1': { kind: 'foe', foe: 'bell' },
      '2': { kind: 'foe', foe: 'bell' },
      '3': { kind: 'foe', foe: 'bell' },
      '4': { kind: 'foe', foe: 'bell' },
      '5': { kind: 'foe', foe: 'bell' },
      C: { kind: 'chest', item: 'charm' },
      D: { kind: 'foe', foe: 'bell' },
      N: { kind: 'npc', speaker: 'zhu', lines: [
        'ㄇㄚ is mother. ㄇㄚˊ is hemp. ㄇㄚˇ is a horse. ㄇㄚˋ is scolding.',
        'The keys: 6 rises, 3 dips, 4 falls, 7 is the light one, space is flat.',
        'They sit above the letters because a roof goes on top. That is the whole mnemonic.',
      ] },
      S: { kind: 'sign', text: 'BELL HALL -- ring, listen, answer. The bells do not repeat themselves twice.' },
      G: { kind: 'gate', prompt: 'The inner gate wants a tone, exactly.', challenge: 'gateTone' },
      X: { kind: 'boss', boss: 'flatMonk' },
      P: { kind: 'portal' },
    },
  }),

  zone({
    id: 10,
    name: 'The Great Lexicon',
    hanzi: '大字典',
    subtitle: 'Whole words, or nothing',
    teaches: [],
    tones: [],
    palette: 'lexicon',
    foeTint: { body: '#4a3f7a', dark: '#2b2450' },
    base: '.',
    openCutscene: 'zone10_open',
    // No closeCutscene: the ending is played by the finale in src/main.js, once.
    closeCutscene: null,
    reward: { xp: 500, item: 'shard' },
    map: [
      '########################',
      '#@....................o#',
      '#..oo....A......B...oo.#',
      '#..oo...............oo.#',
      '#......................#',
      '#....oooo......oooo....#',
      '#....o....N.......o....#',
      '#....o............o....#',
      '#....oooo..C...oooo....#',
      '#..........D...........#',
      '#..oo..............oo..#',
      '#..oo.......S......oo..#',
      '#########G##############',
      '#......................#',
      '#........X.......P.....#',
      '########################',
    ],
    legend: {
      A: { kind: 'foe', foe: 'golem' },
      B: { kind: 'foe', foe: 'golem' },
      C: { kind: 'chest', item: 'tea' },
      D: { kind: 'foe', foe: 'shade' },
      N: { kind: 'npc', speaker: 'lin', lines: [
        'Everything from here is whole words. Initial, medial, final, tone, then the next one.',
        'Do not stop between syllables to think. Think in words. That is the last lesson.',
        'Also: if you beat it and I did not, never tell me.',
      ] },
      S: { kind: 'sign', text: 'THE GREAT LEXICON -- thirty-seven shapes, five roofs, every word there is.' },
      G: { kind: 'gate', prompt: 'The Lexicon door opens for a sentence.', challenge: 'gatePhrase' },
      X: { kind: 'boss', boss: 'hush' },
      P: { kind: 'portal' },
    },
  }),
];

/** Boss definitions, referenced by `legend.X.boss`. */
export const BOSSES = {
  harborMute: {
    name: 'The Harbor Mute', hanzi: '啞霧', sprite: 'bossMute',
    hp: 6, atk: 1, timer: 6000,
    taunt: 'It opens a mouth full of fishhooks and no sound comes out.',
    phases: [{ challenge: 'key', hits: 3 }, { challenge: 'roman', hits: 3 }],
  },
  cleaver: {
    name: 'The Cleaver', hanzi: '刀影', sprite: 'bossCleaver',
    hp: 8, atk: 1, timer: 5500,
    taunt: 'A knife the size of a door, with a tone mark for a handle.',
    phases: [{ challenge: 'key', hits: 4 }, { challenge: 'tone', hits: 4 }],
  },
  kilnWarden: {
    name: 'Kiln Warden', hanzi: '窯守', sprite: 'bossWarden',
    hp: 9, atk: 2, timer: 5200,
    taunt: 'Fired clay, still glowing, wearing three throat-runes as a crown.',
    phases: [{ challenge: 'sound', hits: 4 }, { challenge: 'key', hits: 5 }],
  },
  weaver: {
    name: 'The Weaver', hanzi: '織者', sprite: 'bossWeaver',
    hp: 10, atk: 2, timer: 9000,
    taunt: 'It braids ㄐ, ㄑ and ㄒ into a rope and hangs a syllable from it.',
    phases: [{ challenge: 'key', hits: 4 }, { challenge: 'compose', hits: 3 }],
  },
  sentinel: {
    name: 'Curl-Tongue Sentinel', hanzi: '捲舌衛', sprite: 'bossSentinel',
    hp: 11, atk: 2, timer: 5000,
    taunt: 'Four curled tongues on four stone faces, all of them waiting.',
    phases: [{ challenge: 'sound', hits: 5 }, { challenge: 'compose', hits: 3 }],
  },
  hiss: {
    name: 'Hiss', hanzi: '嘶', sprite: 'bossHiss',
    hp: 12, atk: 2, timer: 4600,
    taunt: 'Salt pours off it in a thin flat sound that never becomes a word.',
    phases: [{ challenge: 'key', hits: 5 }, { challenge: 'sound', hits: 4 }, { challenge: 'compose', hits: 3 }],
  },
  echoOfPeaks: {
    name: 'Echo of the Peaks', hanzi: '嶺回', sprite: 'bossEcho',
    hp: 13, atk: 2, timer: 4600,
    taunt: 'It answers before you speak, which is the problem.',
    phases: [{ challenge: 'sound', hits: 5 }, { challenge: 'compose', hits: 4 }],
  },
  moonWarden: {
    name: 'Moon Warden', hanzi: '月守', sprite: 'bossMoon',
    hp: 14, atk: 2, timer: 8000,
    taunt: 'A round mouth on the water, holding the last two runes under.',
    phases: [{ challenge: 'key', hits: 4 }, { challenge: 'compose', hits: 5 }],
  },
  flatMonk: {
    name: 'The Flat Monk', hanzi: '平僧', sprite: 'bossMonk',
    hp: 15, atk: 2, timer: 6000,
    taunt: 'It speaks in one unbroken level tone. Every word means the same nothing.',
    phases: [{ challenge: 'tone', hits: 6 }, { challenge: 'compose', hits: 5 }],
  },
  hush: {
    name: 'The Hush', hanzi: '無聲', sprite: 'bossHush',
    hp: 18, atk: 3, timer: 14000,
    taunt: 'The space where every sound used to be, and it is looking at you.',
    phases: [
      { challenge: 'compose', hits: 5 },
      { challenge: 'sound', hits: 5 },
      { challenge: 'phrase', hits: 3 },
    ],
  },
};

/**
 * How much longer a fight gives you to answer, by zone.
 *
 * Early zones are generous because the mistake being made is "I do not know
 * this rune"; later zones tighten because by then the mistake is "I know it but
 * I am hunting for the key". The floor is 1.0 -- the base timers in FOE_TYPES
 * are the intended endgame difficulty.
 */
export const ZONE_TIMER_SCALE = {
  1: 2.0, 2: 1.7, 3: 1.5, 4: 1.35, 5: 1.25, 6: 1.15, 7: 1.1, 8: 1.05, 9: 1.0, 10: 1.0,
};

export function zoneTimerScale(zoneId) {
  return ZONE_TIMER_SCALE[zoneId] ?? 1.0;
}

/** Zone lookup by id. */
export const ZONE_BY_ID = new Map(ZONES.map((z) => [z.id, z]));

/** All runes a zone hands out, tones included, as rune ids. */
export function zoneRuneIds(z) {
  return [...z.teaches, ...z.tones.map((t) => `tone${t}`)];
}

/** Every rune id unlocked by clearing zones 1..zoneId. */
export function runesUpTo(zoneId) {
  const ids = [];
  for (const z of ZONES) {
    if (z.id > zoneId) break;
    ids.push(...zoneRuneIds(z));
  }
  return ids;
}

/** Sanity: every symbol is taught exactly once somewhere. */
export function auditCurriculum() {
  const taught = ZONES.flatMap((z) => z.teaches);
  const missing = SYMBOLS.filter((s) => !taught.includes(s.glyph)).map((s) => s.glyph);
  const dupes = taught.filter((g, i) => taught.indexOf(g) !== i);
  return { taught: taught.length, missing, dupes };
}
