import test from 'node:test';
import assert from 'node:assert/strict';
import { ZONES, BOSSES, FOE_TYPES, ITEMS, MAP_W, MAP_H, auditCurriculum, zoneRuneIds, runesUpTo } from '../src/data/worlds.js';
import { loadMap, reachable, isSolidTile } from '../src/engine/tilemap.js';
import { SYMBOLS, TONES } from '../src/data/zhuyin.js';
import { CUTSCENES } from '../src/data/story.js';

const TERRAIN = new Set(['.', ',', '_', '=', '#', 'T', '~', '^', '%', 'o', '"', '*']);

test('there are ten zones with unique ids', () => {
  assert.equal(ZONES.length, 10);
  assert.deepEqual(ZONES.map((z) => z.id), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('every one of the 37 symbols is taught exactly once', () => {
  const audit = auditCurriculum();
  assert.deepEqual(audit.missing, []);
  assert.deepEqual(audit.dupes, []);
  assert.equal(audit.taught, SYMBOLS.length);
});

test('every tone is taught exactly once, and all five are drilled at the Temple', () => {
  const taught = ZONES.flatMap((z) => z.tones);
  assert.equal(new Set(taught).size, taught.length, 'a tone is introduced twice');
  for (const t of TONES) {
    assert.ok(taught.includes(t.number), `tone ${t.number} is never introduced`);
  }
  assert.deepEqual(ZONES.find((z) => z.id === 9).drills, [1, 2, 3, 4, 5]);
});

test('a symbol is taught in the zone its own data claims', () => {
  for (const z of ZONES) {
    for (const glyph of z.teaches) {
      const s = SYMBOLS.find((x) => x.glyph === glyph);
      assert.equal(s.zone, z.id, `${glyph} says zone ${s.zone} but is placed in ${z.id}`);
    }
  }
});

for (const zone of ZONES) {
  test(`zone ${zone.id} (${zone.name}) map is well-formed`, () => {
    assert.equal(zone.map.length, MAP_H, 'height');
    for (const [i, row] of zone.map.entries()) {
      assert.equal(row.length, MAP_W, `row ${i} width`);
    }
    assert.equal(zone.map.join('').split('@').length - 1, 1, 'exactly one spawn');
    assert.ok(TERRAIN.has(zone.base), `base tile "${zone.base}"`);
  });

  test(`zone ${zone.id} legend and markers agree`, () => {
    const used = new Set();
    for (const row of zone.map) {
      for (const ch of row) {
        if (ch === '@' || TERRAIN.has(ch)) continue;
        assert.ok(zone.legend[ch], `marker "${ch}" has no legend entry`);
        used.add(ch);
      }
    }
    for (const key of Object.keys(zone.legend)) {
      assert.ok(used.has(key), `legend entry "${key}" is never placed on the map`);
    }
  });

  test(`zone ${zone.id} places every rune it teaches`, () => {
    const map = loadMap(zone);
    const placed = map.entities.filter((e) => e.kind === 'rune').map((e) => e.glyph);
    assert.deepEqual(placed.sort(), [...zone.teaches].sort());
    const tonesPlaced = map.entities.filter((e) => e.kind === 'toneRune').map((e) => e.tone);
    assert.deepEqual(tonesPlaced.sort(), [...zone.tones].sort(),
      `zone ${zone.id} must place a rune for every tone it introduces`);
  });

  test(`zone ${zone.id} has exactly one gate, boss and portal`, () => {
    const map = loadMap(zone);
    const count = (kind) => map.entities.filter((e) => e.kind === kind).length;
    assert.equal(count('gate'), 1);
    assert.equal(count('boss'), 1);
    assert.equal(count('portal'), 1);
    assert.ok(count('npc') >= 1, 'at least one NPC');
    assert.ok(count('sign') >= 1, 'at least one sign');
  });

  test(`zone ${zone.id} is completable: runes and gate reachable, portal beyond it`, () => {
    const map = loadMap(zone);
    const before = reachable(map);
    const key = (e) => `${e.x},${e.y}`;

    for (const e of map.entities) {
      if (e.kind !== 'rune' && e.kind !== 'toneRune') continue;
      assert.ok(before.has(key(e)), `rune ${e.glyph || e.tone} at ${key(e)} is walled off`);
    }
    const gate = map.entities.find((e) => e.kind === 'gate');
    assert.ok(before.has(key(gate)), 'the gate cannot be reached');

    const portal = map.entities.find((e) => e.kind === 'portal');
    const boss = map.entities.find((e) => e.kind === 'boss');
    assert.ok(!before.has(key(portal)), 'the portal must sit behind the gate');

    const after = reachable(map, { openGates: new Set([gate.marker]) });
    assert.ok(after.has(key(portal)), 'the portal is unreachable even with the gate open');
    assert.ok(after.has(key(boss)), 'the boss is unreachable even with the gate open');
  });

  test(`zone ${zone.id} spawn is on walkable ground`, () => {
    const map = loadMap(zone);
    assert.ok(!isSolidTile(map, map.spawn.x, map.spawn.y));
  });

  test(`zone ${zone.id} references only things that exist`, () => {
    const map = loadMap(zone);
    for (const e of map.entities) {
      if (e.kind === 'foe') assert.ok(FOE_TYPES[e.foe], `unknown foe "${e.foe}"`);
      if (e.kind === 'boss') assert.ok(BOSSES[e.boss], `unknown boss "${e.boss}"`);
      if (e.kind === 'chest') assert.ok(ITEMS[e.item], `unknown item "${e.item}"`);
      if (e.kind === 'npc') assert.ok(Array.isArray(e.lines) && e.lines.length, 'npc has no lines');
    }
    for (const id of [zone.openCutscene, zone.closeCutscene, zone.bossCutscene]) {
      if (id) assert.ok(CUTSCENES[id], `missing cutscene "${id}"`);
    }
    if (zone.reward?.item) assert.ok(ITEMS[zone.reward.item], 'unknown reward item');
  });
}

test('difficulty rises: later bosses have more HP than earlier ones', () => {
  const hp = ZONES.map((z) => BOSSES[loadMap(z).entities.find((e) => e.kind === 'boss').boss].hp);
  for (let i = 1; i < hp.length; i++) {
    assert.ok(hp[i] > hp[i - 1], `zone ${i + 1} boss (${hp[i]}) is not tougher than zone ${i} (${hp[i - 1]})`);
  }
});

test('runesUpTo accumulates the curriculum in order', () => {
  assert.deepEqual(runesUpTo(1).sort(), zoneRuneIds(ZONES[0]).sort());
  assert.equal(runesUpTo(10).length, 42);
  assert.equal(new Set(runesUpTo(10)).size, 42, 'no rune is handed out twice');
});

test('every boss has phases that add up to a real fight', () => {
  for (const [key, boss] of Object.entries(BOSSES)) {
    assert.ok(boss.name && boss.sprite && boss.taunt, `${key} incomplete`);
    assert.ok(boss.hp >= 6, `${key} hp`);
    assert.ok(boss.phases.length >= 2, `${key} needs at least two phases`);
    const hits = boss.phases.reduce((n, p) => n + p.hits, 0);
    assert.ok(hits >= boss.hp / 2, `${key} phases end before the fight does`);
  }
});
