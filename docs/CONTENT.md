# Authoring content

How to add or fix the things the game is made of. Every section ends with what
`npm test` will check, because the tests are the contract.

## A rune

`src/data/zhuyin.js`. This file is the single source of truth — the keyboard,
the chart, the spellbook, every drill and every hint read from it.

```js
{
  glyph: 'ㄆ',            // one character, U+3105..U+312F
  key: 'q',              // its key on a 大千 keyboard
  pinyin: 'p',           // Hanyu Pinyin equivalent
  standalone: 'yi',      // only for ㄧ ㄨ ㄩ, whose standalone spelling differs
  ipa: 'pʰ',
  cls: 'initial',        // initial | medial | final -- drives the IME slots
  family: 'labial',
  name: 'po',
  sound: 'p as in "pay", with a puff of air',   // written for an English speaker
  origin: { char: '攵', reading: 'pū', meaning: 'to tap, to strike' },
  mnemonic: 'ㄅ with its lid blown off by the puff of air.',
  zone: 1,               // which zone hands it out
}
```

Write `sound` for someone who has never heard Mandarin: an English word that
gets them 80% there, plus the correction. Write `mnemonic` as a picture, not a
rule — shapes stick, rules do not.

*Tested*: 37 symbols, 21/3/13 by class, unique glyphs and keys, every field
present, glyphs inside the Bopomofo Unicode block, `zone` agreeing with where
`worlds.js` actually places it.

## A word

`src/data/vocabulary.js`.

```js
{ hanzi: '謝謝', pinyin: 'xièxie', gloss: 'thanks',
  syllables: [['ㄒㄧㄝ', 4], ['ㄒㄧㄝ', 5]] }
```

- One entry in `syllables` per character in `hanzi`. No exceptions.
- Write the syllable **without** its tone mark; give the tone as a number.
  Tone 1 is `1` even though it is unmarked; neutral is `5`.
- Do **not** add a zone. It is computed from the runes used.
- Keep `gloss` short enough to read in a prompt box — "to look for", not
  "to search for something that has been lost".

*Tested*: hanzi count matches syllable count; every glyph is real; every tone is
1–5; slots appear in initial→medial→final order with no repeats; ㄐㄑㄒ are
always followed by ㄧ or ㄩ; the generated key sequence types the word back
correctly through the real composer.

That last check is the useful one — if you mistype a word's zhuyin, the compose
test will fail with the word's name in it.

## A tone minimal pair

`TONE_SETS` in the same file. Same syllable, different tones, different meanings:

```js
{ base: 'ㄊㄤ', pinyin: 'tang', entries: [
  { tone: 1, hanzi: '湯', pinyin: 'tāng', gloss: 'soup' },
  { tone: 2, hanzi: '糖', pinyin: 'táng', gloss: 'sugar' },
  ...
]}
```

These are the whole content of the Tone Temple. Prefer sets where the meanings
are far apart — soup and sugar makes the point; two abstractions do not.

## A zone

`src/data/worlds.js`. A zone is a 24×16 ASCII map, a legend, and some metadata.

```
Terrain    . dirt   , grass   _ sand    = plank   " reeds   * flowers
           # wall   T tree    ~ water   ^ crag    % rubble  o pillar
Solid      # T ~ ^ % o
Spawn      @
Anything else (letters, digits) is an entity marker.
```

```js
{
  id: 4,
  name: 'Vine Pagoda', hanzi: 'ㄐ塔',
  subtitle: 'Three runes that never travel alone',
  teaches: ['ㄐ', 'ㄑ', 'ㄒ', 'ㄧ'],
  tones: [],                    // tones INTRODUCED here
  palette: 'pagoda',            // key of TERRAIN_PALETTES in engine/pixel.js
  base: '.',                    // terrain a marker leaves behind
  openCutscene: 'zone4_open',
  closeCutscene: 'zone4_close',
  reward: { xp: 150, item: 'ink' },
  map: [ /* 16 strings of 24 characters */ ],
  legend: {
    '1': { kind: 'rune', glyph: 'ㄐ' },
    A:   { kind: 'foe', foe: 'scribe' },
    C:   { kind: 'chest', item: 'ink' },
    N:   { kind: 'npc', speaker: 'zhu', lines: ['...'] },
    S:   { kind: 'sign', text: '...' },
    G:   { kind: 'gate', prompt: '...', challenge: 'gateWord' },
    X:   { kind: 'boss', boss: 'weaver' },
    P:   { kind: 'portal' },
  },
}
```

Layout convention every zone follows, and you should too:

```
rows 1–11    open ground: runes, foes, a chest, an NPC, a sign
row  12      a solid wall across the FULL width, with one gate
rows 13–14   the boss, and the portal out
```

The wall must be solid edge to edge. A single walkable character at column 0 or
23 lets the player stroll past the gate — that mistake was in four of the ten
first drafts and the reachability test is what caught it.

*Tested*: rectangular and exactly 24×16; exactly one `@`; every marker in the
legend and every legend entry on the map; exactly one gate, boss and portal;
at least one NPC and one sign; every taught rune placed; every introduced tone
placed; spawn on walkable ground; all runes and the gate reachable from the
spawn; portal and boss reachable **only** once the gate opens; every foe, boss,
item, cutscene and palette actually exists; bosses get tougher zone by zone.

## A foe or a boss

Foes are archetypes in `FOE_TYPES`, bound to one drill:

```js
mute: { name: 'Mute', sprite: 'mute', hp: 3, atk: 1, timer: 6000,
        challenge: 'key', blurb: '...' }
```

`hp` is how many correct answers it takes at base damage. `timer` is the answer
window in milliseconds — the drill kind should drive it (a compose challenge
needs far longer than a key strike).

Bosses live in `BOSSES` and change drill mid-fight:

```js
weaver: { name: 'The Weaver', hanzi: '織者', sprite: 'bossWeaver',
          hp: 10, atk: 2, timer: 9000, taunt: '...',
          phases: [{ challenge: 'key', hits: 4 }, { challenge: 'compose', hits: 3 }] }
```

`sprite` must exist in `BOSS_LOOKS` (`engine/sprites.js`), which pairs one of
three 24×24 bodies with a palette override.

## Dialog and cutscenes

`src/data/story.js`, and nowhere else. A cutscene is a list of lines; `speaker`
is a key of `CHARACTERS` or `null` for narration.

Keep lines under about 90 characters so two fit in the box. The voice is dry and
warm — the player is an adult learning something real. Little Ink is the one who
gets to be funny; Master Zhù explains; Lin Fasthand needles; narration stays
plain.

## A sprite

`src/engine/sprites.js`. Arrays of equal-length strings, characters indexing
`PAL` in `pixel.js`. Characters and objects are 16×16, bosses 24×24, `.` is
transparent.

```js
bell: [
  '................',
  '.......00.......',
  '......0yy0......',
  ...
]
```

Draw the outline in `0` first — a dark silhouette is most of what reads at this
size. Then fill, then one lighter and one darker accent. Resist detail; 16px
does not hold it.

*Tested*: exact dimensions, equal row lengths, every character in the palette,
nothing entirely blank.

## An achievement

`src/data/achievements.js`. A pure predicate over the save:

```js
{ id: 'allTones', name: 'Five Roofs', hanzi: '五聲',
  blurb: 'Recover all five tones.',
  test: (s) => has(s, TONES.map((t) => `tone${t.number}`)) }
```

Checked on every state change, so nothing has to remember to award it, and a
predicate that throws is ignored rather than taking the rest down with it.

Keep them about **learning**, not grinding. "Recovered every initial" and
"mastered all forty-two" are milestones a player can feel. "Answered a thousand
questions" is a treadmill with a badge on it.

*Tested*: unique ids, every field present, a blank save earns nothing, mastery
achievements are not satisfied by mere acquaintance, and a throwing predicate
cannot break the check.

## Music

`THEMES` in `core/audio.js`. Two note lists — a square lead and a triangle bass
— plus a BPM. Notes are `'A4'`, `'C#5'`, `'-'` for a rest. Sixteen steps loops
cleanly. Stay pentatonic unless you want a specific unease.
