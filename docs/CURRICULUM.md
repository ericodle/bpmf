# Curriculum

What the game teaches, in what order, and why that order.

## The claim

Zhuyin is usually taught as a recitation — ㄅㄆㄇㄈ, like an alphabet song. That
is not how anyone uses it. In Taiwan it is a **keyboard layout**: you learn it
so you can type Chinese. So this game teaches the layout as the primary skill
and the shapes as the means to it.

The payoff is concrete. A player who finishes can sit down at any Windows or Mac
machine with Microsoft Bopomofo enabled and type.

## The keyboard is the map

The standard (大千 / "Dai Chien") layout is not arbitrary. Read it in columns:

```
   1 ㄅ    2 ㄉ    3 ˇ     4 ˋ     5 ㄓ    6 ˊ     7 ˙     8 ㄚ    9 ㄞ    0 ㄢ    - ㄦ
    q ㄆ    w ㄊ    e ㄍ    r ㄐ    t ㄔ    y ㄗ    u ㄧ    i ㄛ    o ㄟ    p ㄣ
     a ㄇ    s ㄋ    d ㄎ    f ㄑ    g ㄕ    h ㄘ    j ㄨ    k ㄜ    l ㄠ    ; ㄤ
      z ㄈ    x ㄌ    c ㄏ    v ㄒ    b ㄖ    n ㄙ    m ㄩ    , ㄝ    . ㄡ    / ㄥ
```

- Column `1 Q A Z` is ㄅㄆㄇㄈ — the four labials, in the traditional order.
- Column `2 W S X` is ㄉㄊㄋㄌ — the alveolars.
- `E D C` is ㄍㄎㄏ, `R F V` is ㄐㄑㄒ, `Y H N` is ㄗㄘㄙ.
- `U J M` is ㄧㄨㄩ — the three medials, in one column.
- Tones sit on the number row, above the letters, because a tone is a roof.

Learn one column and you have learned a phonological family. That correspondence
is the spine of the game: **each zone is a column**, and the world map draws every
zone's keys as keycaps so the pattern is impossible to miss.

## How a rune is met

Exactly once, in the village that keeps it, in four beats:

1. **The gate.** A village on the region map flies the banner of its rune. You
   can see what is inside before you go in, and the banner greys out once you
   have it.
2. **The neighbours.** Three villagers, always in the same order: the first
   gives the sound and an example word, the second gives the key, the third
   gives the origin character and the mnemonic. Two villages in and a player
   knows who to ask for what.
3. **The shrine.** Three questions, in the order they were taught: press its
   key, hear its sound and press its key, spell its sound in letters. A wrong
   answer repeats that question rather than restarting — this is the moment the
   rune is being learned, not an exam.
4. **The trophy.** The rune enters your spellbook and becomes a Rune Call.

The village's whole identity comes from the rune's origin character, so the
flavor and the mnemonic are the same fact told twice. ㄅ is from 勹, "to wrap":
its village is a street of porters, its notice board says all goods wrapped and
no goods opened, and its Rune Call wraps you in cloth to turn a blow. A player
who remembers the porter who once wrapped a goat remembers 勹, and remembers ㄅ.

## Zone order

Each zone is a **region**: a hub with one village per rune it introduces, a gate,
and a boss.

| # | Region | Teaches | Tones | Keys |
|---|---|---|---|---|
| 1 | Bo Harbor | ㄅ ㄆ ㄇ ㄈ ㄚ | 1, 4 | `1 Q A Z 8` |
| 2 | Knife Terrace | ㄉ ㄊ ㄋ ㄌ ㄛ ㄜ | 2, 3 | `2 W S X I K` |
| 3 | Cliffside Kilns | ㄍ ㄎ ㄏ ㄞ ㄟ | 5 | `E D C 9 O` |
| 4 | Vine Pagoda | ㄐ ㄑ ㄒ ㄧ | — | `R F V U` |
| 5 | Retroflex Ruins | ㄓ ㄔ ㄕ ㄖ ㄠ ㄡ | — | `5 T G B L .` |
| 6 | Salt Flats | ㄗ ㄘ ㄙ ㄢ ㄣ | — | `Y H N 0 P` |
| 7 | Nasal Heights | ㄤ ㄥ ㄦ ㄨ | — | `; / - J` |
| 8 | Moon Cistern | ㄩ ㄝ | — | `M ,` |
| 9 | Tone Temple | — (drills all five) | — | `Space 6 3 4 7` |
| 10 | The Great Lexicon | — (whole words and sentences) | — | everything |

Two constraints shaped this order, and they pull against each other:

1. **Phonological grouping**, which is also keyboard grouping. Teaching ㄅㄆㄇㄈ
   together is right for the mouth *and* right for the fingers.
2. **Being able to say something.** You cannot form a syllable out of consonants.
   So a vowel rides along with almost every consonant group: ㄚ arrives in zone 1
   so that the very first battle can be about 媽 and 爸, not about abstract shapes.

ㄧ deliberately arrives in zone 4 with ㄐㄑㄒ, because those three initials
*cannot appear without* ㄧ or ㄩ. Teaching them apart would mean teaching a rule
the player immediately has to break.

## The six drills

Ordered by what they demand of the player:

| Drill | Prompt | Answer | Teaches |
|---|---|---|---|
| `key` | the rune | press its key | shape → position |
| `sound` | a romanization, spoken | press its key | sound → position |
| `roman` | the rune | spell the sound in letters | shape → sound |
| `tone` | a word, spoken | press the tone key | pitch → mark |
| `compose` | a word in hanzi + gloss | type the whole syllable | word → full IME entry |
| `phrase` | a sentence | type all of it | fluency |

Each foe archetype is bound to one drill, so encountering a Word Golem *means*
"you are about to be asked to type a whole word". Bosses move through phases
that switch drills mid-fight, which is why the last fight of a zone is harder
than the first even at the same HP.

## Difficulty

Answer windows are generous early and tighten as you go, because the mistake
being made changes. In Bo Harbor the mistake is "I do not know this rune"; by
the Tone Temple it is "I know it but I am hunting for the key", and only the
second one is worth putting a clock on.

| Zone | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Timer × | 2.0 | 1.7 | 1.5 | 1.35 | 1.25 | 1.15 | 1.1 | 1.05 | 1.0 | 1.0 |

The base timers in `FOE_TYPES` are the intended endgame difficulty, so the
multiplier floors at 1.0. New Game+ multiplies by a further 0.8 and starts with
the keyboard unlabeled. Timers can also be switched off entirely in Settings —
the drills still teach; they just stop being a race.

## Mastery

Every answer anywhere — campaign, gate, Dojo — is folded into one record per
rune (`src/core/srs.js`):

```
box       0..5, Leitner. Correct: +1. Wrong: −2, because forgetting is fast.
streak    consecutive correct
avgMs     rolling average answer time
strength  0..1, blended from box (55%), accuracy (30%) and speed (15%)
due       when this rune should come back, from its box
```

`strength` drives three visible things: the keyboard heat map in **Records**,
the bar under each rune in the **Spellbook**, and which rune the generator picks
next — challenge selection is weighted by `(1 − strength)²`, so weak runes come
up roughly four times as often as mastered ones without ever fully retiring.

Mastery requires `box ≥ 3` **and** a streak of at least 2. One miss breaks it.
That is intentional: a rune you get right only when you are concentrating is not
one you can type.

## Vocabulary gating

152 words, each stored as syllables plus tone. A word's zone is **computed**
from the runes it contains, never hand-assigned:

```js
wordZone(word) = max(zone of every symbol, zone of every tone)
```

So the game can never ask you to type a rune you have not been given, and adding
a word to the list automatically files it in the right place. The test suite
proves this holds for all six drills across all ten zones.

Word choice favors the frequent and the concrete — family, numbers, food, verbs
you would use on day one — with tone minimal pairs (媽 麻 馬 罵 嗎, 湯 糖 躺 燙)
reserved for the Tone Temple, where being wrong is the whole lesson.

## What the game does not teach

- **Reading hanzi.** Characters appear as prompts with glosses, but recognizing
  them is not tested. Zhuyin is the subject.
- **Tone sandhi.** 不 and 一 change tone in context; the game uses citation
  tones and does not drill the alternations.
- **Erhua.** ㄦ is taught as a syllable, not as a suffix.
- **Handwriting.** Stroke order is out of scope for a typing game.

These are honest omissions, not oversights. A player who finishes can type any
Mandarin syllable; learning to *read* is the sequel Little Ink offers at the end.
