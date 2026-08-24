# Architecture

## The shape of it

```
                      index.html
                          │
                       src/main.js  ── boot, title, HUD, zone transitions
                          │
        ┌─────────────────┼─────────────────┐
        │                 │                 │
     game/             ui/               core/
   overworld         dialog            store  (the save)
   battle            menus             srs    (mastery)
   puzzle            dojo              audio
   challenges        keyboardView      events
   composer          dom               rng
        │                                   │
        └──────────► engine/ ◄──────────────┘
                pixel · sprites · tiles
                tilemap · loop · input
                          │
                       data/
        zhuyin · keyboard · vocabulary · worlds · story
```

Dependency rule, enforced by convention and reviewed in every change:

- `data/` imports nothing but `data/`.
- `engine/` imports `data/` only where a map format demands it (`tilemap.js`),
  never `game/` or `ui/`.
- `core/` never imports `ui/`.
- `game/` and `ui/` may import anything below them.

## The three loops

**1. The frame loop** (`engine/loop.js`) runs update at a fixed 60 Hz and render
once per animation frame. Fixed-step update is why walking speed and battle
timers are identical on a 60 Hz laptop and a 144 Hz monitor. A backgrounded tab
hands back a huge delta; the loop clamps it rather than simulating an hour of
enemy movement in one frame.

**2. The teaching loop.** A rune is met exactly once, in the village that keeps
it, and always in the same shape:

```
region map → village gate → three villagers → trophy shrine → the rune
              (bump)        sound · key ·      three questions   + its Rune Call
                            origin
```

Villager dialog is half authored and half generated. The *flavor* is written
per village in `data/villages.js`; the *teaching* — the sound, the key, the
origin — is built from `data/zhuyin.js` by `villagerLines()` at the moment the
dialog opens. That split is deliberate: a correction to a rune's data corrects
every village that mentions it, and no line can quietly drift out of step with
the facts.

A village is not its own scene. `game/village.js` assembles one into a
zone-shaped object — a layout from `data/villageLayouts.js` for the geometry,
the rune's content for the people, and the parent region's palette and foe tint
for the colors — and hands it to the same `Overworld` that runs the regions. One
movement implementation, one renderer, two kinds of place.

**3. The learning loop.** Every drill, everywhere, is the same three steps:

```
challenges.generate(kind, {pool, unlocked, records, rng})
        ↓                       ↑
   player answers          srs.grade()
        ↓                       ↑
   challenges.grade()  ─────────┘
```

Battles (`game/battle.js`), gates (`game/puzzle.js`) and the Dojo
(`ui/dojo.js`) are three different *wrappers* over that loop — with HP, without
HP, and with a score. They share the generator, the grader and the SRS, which
is why practice anywhere counts everywhere.

**4. The save loop.** Nothing writes to state directly. `store.update(recipe)`
mutates, schedules a debounced `localStorage` write, and emits
`state:changed`; the HUD listens and repaints. Reads go through `getState()`,
which returns the live object — treat it as read-only.

## Rune Calls

Winning a trophy unlocks a special move keyed to that rune, drawn from its
etymology: ㄅ is from 勹, "to wrap", so calling ㄅ wraps you and turns the next
blow. `data/specials.js` holds forty-two of these over seven effects — strike,
guard, mend, still, reveal, drain, surge — and `resolveCall()` scales the power
by how well the SRS says you know that rune.

In battle a **Voice** meter fills on correct answers. When it is full, Tab opens
the call and you choose a rune *by pressing its key*. That is the point of the
whole system: the reward for knowing a rune is one more chance to prove you know
it, under pressure, with the clock stopped and something at stake.

## Rendering

Everything world-facing is drawn into a 320×192 back buffer and blitted to the
visible canvas at an integer scale with `imageSmoothingEnabled = false`. That
single decision is what makes it look like a real low-res game instead of a
smooth one pretending.

- **Sprites** are arrays of strings indexing a shared palette, baked once into
  offscreen canvases and cached (`pixel.bakeSprite`). Recoloring a boss is a
  palette override, not a second drawing.
- **Terrain** is generated, not drawn: `engine/tiles.js` produces four
  deterministic variants per terrain type per palette, chosen by a hash of the
  tile's map position, so a field looks varied but never shimmers.
- **Text**, including zhuyin and hanzi, goes through `pixel.pixelText`, which
  renders into a scratch canvas, hard-thresholds the alpha so there are no grey
  fringes, and caches the bitmap. This is how CJK glyphs get a pixel look with
  no font file.
- **UI panels are DOM**, not canvas. Menus, battles and dialogs need selectable
  text, real focus handling and screen-reader labels. The canvas draws the world
  and the battle arena; everything else is HTML styled to match.

## Input

One keyboard, two consumers: walking and typing. `engine/input.js` holds an
explicit `mode` (`overworld` / `typing` / `menu` / `locked`) and routes
`keydown` accordingly, emitting semantic events on the bus (`input:interact`,
`type:key`, `menu:select`). Nothing else attaches a global key listener except
modals, which capture Escape.

Key events carry **both** identities:

```js
bus.emit('type:key', { key, char })
```

`key` is the physical position normalized through the 大千 layout (`KeyQ` → `q`
even on Dvorak), because the thing being learned is where a rune *sits*.
`char` is what the player's own layout produced, used by the spelling drill
where the letters themselves are the answer.

## Maps

A zone map is 24×16 characters. Terrain is punctuation; every letter or digit is
an entity marker looked up in the zone's `legend`, and `@` is the spawn. On
load, markers are replaced with the zone's base terrain and become entities
carrying their marker — which is what the save file records, so "chest C in zone
3 is open" needs no coordinates and survives a map edit that moves it.

`engine/tilemap.js` also exposes `reachable()`, a flood fill used by the tests
to prove every map is completable: all runes reachable from the spawn, the gate
reachable, the portal and boss reachable *only* after the gate opens. Four of
the ten first-draft maps failed this. Keep it.

## Audio

No files. `core/audio.js` has three parts:

- **SFX**: short WebAudio envelopes, named (`sfx('correct')`).
- **Music**: a step sequencer over pentatonic note lists, one theme per zone
  plus battle, boss and victory. Two oscillators — square lead, triangle bass.
- **Speech**: `speechSynthesis` with a `zh-TW` voice preference, scored so
  Traditional-Chinese voices win over generic `zh`. If the browser has no
  Mandarin voice, `speak()` returns false and the UI says so once rather than
  failing silently forever.

Browsers refuse to start an AudioContext before a gesture, so `unlock()` is
wired to the first key press or pointer down anywhere in the document.

## Save format

One versioned JSON blob under `bpmf-adventure/save/v1`:

```jsonc
{
  "version": 1,
  "player":   { "level", "xp", "hp", "maxHp", "atk", "ink", "items" },
  "progress": {
    "currentZone", "furthestZone", "clearedZones", "seenCutscenes",
    "runes":  { "ㄅ": { "seen","correct","streak","box","due","avgMs","strength" } },
    "zones":  { "1": { "taken": ["A","C"], "gateOpen": true, "bossDefeated": false } }
  },
  "stats":    { "answers","correct","bestCombo","fastestMs","battlesWon","deaths","drillBest" },
  "settings": { "music","sfx","volume","speech","hints","timers", ... }
}
```

Unknown versions are discarded rather than migrated blindly; corrupt JSON falls
back to a fresh save. Missing fields are filled from defaults on load, so adding
a setting never breaks an existing save. When the shape changes incompatibly,
bump `SAVE_VERSION` and add a step to `migrate()`.

## Why no framework

The whole game is ~6,000 lines. A framework would add a build step, a
dependency tree that rots, and an abstraction between the player's key press and
the sound it makes. `ui/dom.js` is forty lines of `el()` and does the job.
