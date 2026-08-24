import test from 'node:test';
import assert from 'node:assert/strict';
import { VILLAGES, villagerLines, trophyLines } from '../src/data/villages.js';
import { LAYOUTS, VILLAGE_W, VILLAGE_H } from '../src/data/villageLayouts.js';
import { SPECIALS, EFFECTS, resolveCall, describeCall, VOICE_MAX } from '../src/data/specials.js';
import { makeVillageZone } from '../src/game/village.js';
import { ALL_RUNE_IDS, runeById } from '../src/data/zhuyin.js';
import { ZONES, ITEMS } from '../src/data/worlds.js';
import { loadMap, reachable, isSolidTile } from '../src/engine/tilemap.js';

const TERRAIN = new Set(['.', ',', '_', '=', '#', 'T', '~', '^', '%', 'o', '"', '*']);
const MARKERS = ['@', 'P', 'X', 'S', 'C', '1', '2', '3'];

/** The region that introduces a given rune. */
function regionFor(runeId) {
  const toneMatch = /^tone([1-5])$/.exec(runeId);
  return ZONES.find((z) => (toneMatch
    ? z.tones.includes(Number(toneMatch[1]))
    : z.teaches.includes(runeId)));
}

// --- layouts --------------------------------------------------------------

test('every layout is 20x14 and made of known terrain', () => {
  for (const [name, layout] of Object.entries(LAYOUTS)) {
    assert.equal(layout.map.length, VILLAGE_H, `${name} height`);
    layout.map.forEach((row, i) => assert.equal(row.length, VILLAGE_W, `${name} row ${i}`));
    assert.ok(TERRAIN.has(layout.base), `${name} base "${layout.base}"`);
    for (const ch of layout.map.join('')) {
      assert.ok(TERRAIN.has(ch) || MARKERS.includes(ch), `${name} has stray character "${ch}"`);
    }
  }
});

test('every layout has exactly one of each marker', () => {
  for (const [name, layout] of Object.entries(LAYOUTS)) {
    const flat = layout.map.join('');
    for (const marker of MARKERS) {
      const count = flat.split(marker).length - 1;
      assert.equal(count, 1, `${name} has ${count} of "${marker}"`);
    }
  }
});

// --- villages -------------------------------------------------------------

test('every rune has a village', () => {
  for (const id of ALL_RUNE_IDS) {
    assert.ok(VILLAGES[id], `${id} has no village`);
  }
  assert.equal(Object.keys(VILLAGES).length, ALL_RUNE_IDS.length);
});

test('every village is complete and uses a real layout', () => {
  for (const [id, village] of Object.entries(VILLAGES)) {
    assert.ok(village.name && village.hanzi, `${id} name`);
    assert.ok(LAYOUTS[village.layout], `${id} layout "${village.layout}"`);
    assert.ok(village.trade && village.trade.length > 10, `${id} trade`);
    assert.equal(village.npcs.length, 3, `${id} needs three neighbours`);
    for (const [name, hanzi, line] of village.npcs) {
      assert.ok(name && hanzi && line, `${id} has an incomplete villager`);
      assert.ok(line.length <= 110, `${id}: "${line}" is too long for the box`);
    }
    assert.ok(village.sign, `${id} sign`);
    assert.ok(village.trophy, `${id} trophy line`);
  }
});

test('village names are all different', () => {
  const names = Object.values(VILLAGES).map((v) => v.name);
  assert.equal(new Set(names).size, names.length, 'two villages share a name');
});

test('neighbouring villages do not look alike, with two deliberate exceptions', () => {
  // The five tone bells are all temples on purpose, and ㄜ's village is written
  // as the sister settlement to ㄛ's, so those two share a shape by design.
  const DELIBERATE = new Set(['tone1', 'tone2', 'tone3', 'tone4', 'tone5', 'ㄜ']);
  for (const zone of ZONES) {
    const runes = [...zone.teaches, ...zone.tones.map((t) => `tone${t}`)]
      .filter((r) => !DELIBERATE.has(r));
    if (runes.length < 2) continue;
    const layouts = runes.map((r) => VILLAGES[r].layout);
    assert.equal(new Set(layouts).size, layouts.length,
      `zone ${zone.id} repeats a layout: ${runes.map((r, i) => `${r}=${layouts[i]}`).join(', ')}`);
  }
});

test('every layout is used by at least one village', () => {
  const used = new Set(Object.values(VILLAGES).map((v) => v.layout));
  for (const name of Object.keys(LAYOUTS)) {
    assert.ok(used.has(name), `layout "${name}" is never used`);
  }
});

test('villager dialog teaches the sound, the key and the origin, in that order', () => {
  for (const id of ALL_RUNE_IDS) {
    const rune = runeById(id);
    const isTone = !rune.glyph;
    const glyph = rune.glyph || rune.display;

    const first = villagerLines(id, 0).join(' ');
    const second = villagerLines(id, 1).join(' ');
    const third = villagerLines(id, 2).join(' ');

    if (isTone) {
      assert.match(first, /Tone [1-5]/, `${id} villager 1 should name the tone`);
    } else {
      assert.ok(first.includes(rune.sound), `${id} villager 1 should give the sound`);
    }
    assert.ok(second.includes('key'), `${id} villager 2 should give the key`);
    assert.ok(second.includes(glyph), `${id} villager 2 should show the rune`);
    if (!isTone) {
      assert.ok(third.includes(rune.origin.char), `${id} villager 3 should give the origin`);
    }
  }
});

test('every villager line fits the dialog box', () => {
  for (const id of ALL_RUNE_IDS) {
    for (let i = 0; i < 3; i++) {
      for (const line of villagerLines(id, i)) {
        assert.ok(line.length <= 120, `${id}/${i}: "${line}" is ${line.length} characters`);
      }
    }
  }
});

test('the trophy scene names the rune and the call it unlocks', () => {
  for (const id of ALL_RUNE_IDS) {
    const lines = trophyLines(id);
    assert.equal(lines.length, 3, `${id} trophy scene`);
    assert.ok(lines[2].includes(SPECIALS[id].name), `${id} should announce its Rune Call`);
  }
});

// --- built village maps ---------------------------------------------------

for (const id of ALL_RUNE_IDS) {
  test(`${id}'s village builds and is walkable`, () => {
    const region = regionFor(id);
    assert.ok(region, `${id} belongs to no region`);
    const zone = makeVillageZone(id, region);
    assert.ok(zone, `${id} village did not build`);
    assert.equal(zone.isVillage, true);
    assert.equal(zone.palette, region.palette, 'a village wears its region');

    const map = loadMap(zone);
    const kinds = map.entities.map((e) => e.kind).sort();
    assert.deepEqual(kinds, ['chest', 'exit', 'npc', 'npc', 'npc', 'shrine', 'sign']);
    assert.ok(!isSolidTile(map, map.spawn.x, map.spawn.y), 'spawn is on solid ground');

    const seen = reachable(map);
    for (const e of map.entities) {
      assert.ok(seen.has(`${e.x},${e.y}`), `${id}: ${e.kind} is walled off`);
    }
    const chest = map.entities.find((e) => e.kind === 'chest');
    assert.ok(ITEMS[chest.item], `${id}: unknown gift "${chest.item}"`);
  });
}

// --- rune calls -----------------------------------------------------------

test('every rune has a call with a real effect', () => {
  for (const id of ALL_RUNE_IDS) {
    const special = SPECIALS[id];
    assert.ok(special, `${id} has no call`);
    assert.ok(special.name && special.hanzi && special.blurb, `${id} call is incomplete`);
    assert.ok(EFFECTS[special.effect], `${id} has unknown effect "${special.effect}"`);
  }
});

test('call names are all different', () => {
  const names = Object.values(SPECIALS).map((s) => s.name);
  assert.equal(new Set(names).size, names.length, 'two calls share a name');
});

test('all seven effects are actually used', () => {
  const used = new Set(Object.values(SPECIALS).map((s) => s.effect));
  for (const effect of Object.keys(EFFECTS)) {
    assert.ok(used.has(effect), `no rune uses "${effect}"`);
  }
});

test('a call gets stronger the better you know the rune', () => {
  const weak = resolveCall('ㄆ', 0, 1);
  const strong = resolveCall('ㄆ', 1, 1);
  assert.ok(strong.power > weak.power, 'mastery should matter');
  assert.equal(resolveCall('nope', 1, 1), null);
});

test('every call can describe itself in a sentence', () => {
  for (const id of ALL_RUNE_IDS) {
    const text = describeCall(id, 0.5, 1);
    assert.ok(text.length > 5, `${id}: "${text}"`);
  }
});

test('the voice meter fills in a sane number of answers', () => {
  const { VOICE_PER_CORRECT, VOICE_PER_FAST } = { VOICE_PER_CORRECT: 22, VOICE_PER_FAST: 34 };
  assert.ok(VOICE_MAX / VOICE_PER_FAST >= 2, 'a call should cost more than two fast answers');
  assert.ok(VOICE_MAX / VOICE_PER_CORRECT <= 6, 'a call should not take all day');
});
