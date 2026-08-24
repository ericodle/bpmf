# ㄅㄆㄇ Adventure — The Shattered Script

A pixel RPG that teaches you **bopomofo** (zhuyin fuhao, ㄅㄆㄇㄈ) and, more
importantly, **where every rune lives on a real Taiwanese keyboard**.

You wash ashore on an archipelago that has lost its voice. Every rune is kept by
a village, and every village is built out of that rune's own history: ㄅ comes
from 勹, "to wrap", so ㄅ's village is a street of porters who wrap everything
twice. You learn the rune from the people who live there — one gives you the
sound, one the key, one the origin — and then prove it at their trophy shrine.

Win the trophy and the rune becomes a **Rune Call**: a special move you unleash
in battle by typing its key. Learning ㄅ teaches you to wrap; calling it wraps
you in cloth and turns a blow. The mnemonic and the move are the same thing.

The mechanic *is* the skill. There is no separate "lesson" screen.

```
npm start                  # python3 -m http.server 8000
```

Then visit <http://localhost:8000>. Any static server will do — there is no
build step, no bundler and no dependencies. (Opening `index.html` straight off
disk does *not* work: browsers refuse to load ES modules over `file://`.)

## What's in it

| | |
|---|---|
| **10 regions** | Bo Harbor → Knife Terrace → Cliffside Kilns → Vine Pagoda → Retroflex Ruins → Salt Flats → Nasal Heights → Moon Cistern → Tone Temple → The Great Lexicon |
| **42 villages** | One per rune, themed on its origin character, with three neighbours who each teach a different part of it |
| **42 Rune Calls** | Every recovered rune becomes a limit break — strike, guard, mend, still, reveal, drain or surge |
| **42 runes** | All 37 zhuyin symbols plus the 5 tones, each with its key, its origin character, and a mnemonic |
| **6 drills** | strike the key · sound to key · spell the sound · name the tone · type the word · type the sentence |
| **204 words** | Real vocabulary, gated so a word only appears once you know every rune in it |
| **RPG systems** | HP, XP, scribe levels, brush damage, combos, ink for hints, chests, bosses with phases |
| **Spaced repetition** | Every answer anywhere in the game feeds one mastery model; weak runes come back sooner |
| **The Dojo** | Review, Speed Drill, Word Forge, Tone Ear — practice without dying |
| **18 titles** | Earned for milestones that mean something: every initial, every tone, mastery, blind typing |
| **New Game+** | The same ten islands with the keyboard unlabeled and every clock a fifth shorter |

## The actual lesson

Zhuyin is not an alphabet you recite, it is a **keyboard layout**. The four
labials ㄅㄆㄇㄈ are the keys `1 Q A Z` — one column, top to bottom. ㄉㄊㄋㄌ
are the next column over. Most zones in the game are exactly one of those
columns, and the world map draws every island's keys as keycaps — so exploring
the archipelago is the same act as learning where your fingers go.

```
1ㄅ 2ㄉ 3ˇ 4ˋ 5ㄓ 6ˊ 7˙ 8ㄚ 9ㄞ 0ㄢ -ㄦ
 qㄆ wㄊ eㄍ rㄐ tㄔ yㄗ uㄧ iㄛ oㄟ pㄣ
  aㄇ sㄋ dㄎ fㄑ gㄕ hㄘ jㄨ kㄜ lㄠ ;ㄤ
   zㄈ xㄌ cㄏ vㄒ bㄖ nㄙ mㄩ ,ㄝ .ㄡ /ㄥ
                 space = tone 1
```

The composer in the game behaves like a real IME: one initial, one medial, one
final, and a **tone key commits the syllable**. If you learn to type 媽媽 here,
you can type it in Microsoft Bopomofo tomorrow.

## Controls

| Key | Does |
|---|---|
| Arrows / WASD | Walk. Walk into things to talk, open, or fight them |
| Space / Enter | Talk, advance dialog, and *tone 1* while typing |
| Esc | Pause menu (spellbook, chart, dojo, map, records, settings) |
| Tab | Rune Call when the Voice meter is lit; a drop of ink for a hint when it is not |
| Backspace | Undo the last rune you typed |
| M / I / H | World map · spellbook · "where do I go next?" |

Touch devices get a d-pad and the on-screen keyboard; the whole game is
playable with a thumb.

## Requirements

A browser from the last few years. That is the whole list — no build, no
bundler, no dependencies, no network calls. Sprites are character grids, sound
is synthesized with WebAudio, and spoken Mandarin uses whatever `zh-TW` voice
your browser already has (if it has none, the game just stays quiet about it).

Progress is saved in `localStorage` on your own machine and can be exported to
a file from **Settings → Export save**.

## Development

```
npm test              # 269 unit tests: data, IME, SRS, villages, calls, reachability
npm run test:browser  # 60+ checks: a headless playthrough from title to ending
npm start             # static server on :8000
```

Add `?debug=1` to the URL for a console API (`BPMF.zone(9)`, `BPMF.learnAll()`,
`BPMF.walkTo('boss')`). See [CLAUDE.md](CLAUDE.md) for the map of the codebase
and [docs/](docs/) for the architecture, curriculum and content-authoring
guides.

## License

MIT. The zhuyin data — keys, origins, romanizations — is factual reference
material; corrections are more welcome than compliments.
