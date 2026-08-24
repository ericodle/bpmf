import test from 'node:test';
import assert from 'node:assert/strict';
import { loadMap, tileAt, isSolidTile, entityAt, isBlocked, reachable } from '../src/engine/tilemap.js';
import { ZONES, SOLID_TILES } from '../src/data/worlds.js';

const zone = ZONES[0];

test('loadMap replaces markers with the zone base tile', () => {
  const map = loadMap(zone);
  for (const e of map.entities) {
    assert.equal(tileAt(map, e.x, e.y), zone.base,
      `entity ${e.marker} left a "${tileAt(map, e.x, e.y)}" behind`);
  }
  assert.equal(tileAt(map, map.spawn.x, map.spawn.y), zone.base);
});

test('out-of-bounds reads as wall, not as undefined', () => {
  const map = loadMap(zone);
  assert.equal(tileAt(map, -1, 5), '#');
  assert.equal(tileAt(map, 999, 5), '#');
  assert.ok(isSolidTile(map, -1, -1));
});

test('solid terrain blocks and open terrain does not', () => {
  const map = loadMap(zone);
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      assert.equal(isSolidTile(map, x, y), SOLID_TILES.has(tileAt(map, x, y)));
    }
  }
});

test('entityAt finds a placed entity and ignores removed ones', () => {
  const map = loadMap(zone);
  const chest = map.entities.find((e) => e.kind === 'chest');
  assert.equal(entityAt(map, chest.x, chest.y), chest);
  chest.removed = true;
  assert.equal(entityAt(map, chest.x, chest.y), null);
});

test('a closed gate blocks and an open one does not', () => {
  const map = loadMap(zone);
  const gate = map.entities.find((e) => e.kind === 'gate');
  assert.equal(isBlocked(map, gate.x, gate.y), true);
  assert.equal(isBlocked(map, gate.x, gate.y, { openGates: new Set([gate.marker]) }), false);
});

test('a portal is walked onto; a village is walked into', () => {
  const map = loadMap(zone);
  const village = map.entities.find((e) => e.kind === 'village');
  const portal = map.entities.find((e) => e.kind === 'portal');
  assert.equal(isBlocked(map, portal.x, portal.y), false, 'portals are stepped on');
  assert.equal(isBlocked(map, village.x, village.y), true, 'villages are entered by bumping');
});

test('reachable stops at solid terrain', () => {
  const map = loadMap(zone);
  const seen = reachable(map);
  for (const key of seen) {
    const [x, y] = key.split(',').map(Number);
    const gate = map.entities.find((e) => e.kind === 'gate' && e.x === x && e.y === y);
    if (gate) continue;   // the gate cell itself is marked but not walked through
    assert.ok(!isSolidTile(map, x, y), `flood fill entered solid tile ${key}`);
  }
});

test('reachable can start somewhere other than the spawn', () => {
  const map = loadMap(zone);
  const portal = map.entities.find((e) => e.kind === 'portal');
  const fromPortal = reachable(map, { from: portal });
  assert.ok(fromPortal.has(`${portal.x},${portal.y}`));
  assert.ok(!fromPortal.has(`${map.spawn.x},${map.spawn.y}`), 'the wall works from both sides');
});
