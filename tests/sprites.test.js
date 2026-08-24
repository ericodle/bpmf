import test from 'node:test';
import assert from 'node:assert/strict';
import { SPRITES, BOSS_SPRITES, BOSS_LOOKS, FOE_BODY_KEYS, playerSprite } from '../src/engine/sprites.js';
import { PAL, TERRAIN_PALETTES } from '../src/engine/pixel.js';
import { ZONES, BOSSES, FOE_TYPES } from '../src/data/worlds.js';

test('character and object sprites are 16x16', () => {
  for (const [name, rows] of Object.entries(SPRITES)) {
    assert.equal(rows.length, 16, `${name} height`);
    rows.forEach((row, i) => assert.equal(row.length, 16, `${name} row ${i}`));
  }
});

test('boss sprites are 24x24', () => {
  for (const [name, rows] of Object.entries(BOSS_SPRITES)) {
    assert.equal(rows.length, 24, `${name} height`);
    rows.forEach((row, i) => assert.equal(row.length, 24, `${name} row ${i}`));
  }
});

test('every pixel character exists in the palette', () => {
  const all = [...Object.entries(SPRITES), ...Object.entries(BOSS_SPRITES)];
  for (const [name, rows] of all) {
    for (const row of rows) {
      for (const ch of row) {
        assert.ok(ch in PAL, `${name}: "${ch}" is not a palette entry`);
      }
    }
  }
});

test('no sprite is entirely empty', () => {
  for (const [name, rows] of Object.entries(SPRITES)) {
    assert.ok(rows.some((r) => /[^.]/.test(r)), `${name} draws nothing`);
  }
});

test('the player has all six walk frames', () => {
  for (const name of ['player_down', 'player_down2', 'player_up', 'player_up2', 'player_side', 'player_side2']) {
    assert.ok(SPRITES[name], `missing ${name}`);
  }
  assert.equal(playerSprite('left', 0).flip, true);
  assert.equal(playerSprite('right', 0).flip, false);
  assert.notEqual(playerSprite('down', 0).name, playerSprite('down', 1).name, 'walk animation alternates');
});

test('every boss in the data has a look and a body that exists', () => {
  for (const [key, boss] of Object.entries(BOSSES)) {
    const look = BOSS_LOOKS[boss.sprite];
    assert.ok(look, `${key} uses sprite "${boss.sprite}" with no look defined`);
    assert.ok(BOSS_SPRITES[look.body], `${boss.sprite} uses body "${look.body}" which does not exist`);
  }
});

test('every zone names a terrain palette that exists', () => {
  for (const z of ZONES) {
    assert.ok(TERRAIN_PALETTES[z.palette], `zone ${z.id} palette "${z.palette}"`);
  }
});

test('terrain palettes define every color the tile generator reads', () => {
  const needed = ['base', 'base2', 'grass', 'grass2', 'water', 'water2', 'solid', 'solid2', 'tree', 'accent'];
  for (const [name, pal] of Object.entries(TERRAIN_PALETTES)) {
    for (const key of needed) {
      assert.match(pal[key] || '', /^#[0-9a-f]{6}$/i, `${name}.${key}`);
    }
  }
});

test('every zone declares a foe tint the sprites can use', () => {
  for (const z of ZONES) {
    assert.ok(z.foeTint, `zone ${z.id} has no foeTint`);
    assert.match(z.foeTint.body, /^#[0-9a-f]{6}$/i, `zone ${z.id} body`);
    assert.match(z.foeTint.dark, /^#[0-9a-f]{6}$/i, `zone ${z.id} dark`);
  }
});

test('every foe archetype names body keys that exist in its sprite', () => {
  for (const key of Object.keys(FOE_TYPES)) {
    const sprite = FOE_TYPES[key].sprite;
    assert.ok(SPRITES[sprite], `${key} points at missing sprite "${sprite}"`);
    const bodyKeys = FOE_BODY_KEYS[sprite];
    assert.ok(bodyKeys && bodyKeys.length, `${sprite} has no body keys to tint`);
    const used = new Set(SPRITES[sprite].join('').split(''));
    for (const k of bodyKeys) {
      assert.ok(used.has(k), `${sprite} body key "${k}" never appears in the art`);
    }
  }
});

test('the ten bosses are spread across the available silhouettes', () => {
  const bodies = Object.values(BOSSES).map((b) => BOSS_LOOKS[b.sprite].body);
  const counts = {};
  for (const b of bodies) counts[b] = (counts[b] || 0) + 1;
  assert.ok(Object.keys(counts).length >= 4, `only ${Object.keys(counts).length} silhouettes in use`);
  for (const [body, n] of Object.entries(counts)) {
    assert.ok(n <= 3, `${body} is reused ${n} times`);
  }
});
