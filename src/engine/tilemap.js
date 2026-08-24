/**
 * Turning a zone's ASCII map into something the game can walk around in.
 *
 * `loadMap` returns terrain (markers already replaced by the zone's base tile)
 * plus the entity list. Entities carry the marker they came from so save data
 * can record "chest B in zone 3 is already open" without coordinates.
 */

import { SOLID_TILES, MAP_W, MAP_H } from '../data/worlds.js';

export function loadMap(zone) {
  const terrain = [];
  const entities = [];
  let spawn = { x: 1, y: 1 };

  zone.map.forEach((row, y) => {
    const cells = [];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '@') {
        spawn = { x, y };
        cells.push(zone.base);
        continue;
      }
      const def = zone.legend[ch];
      if (def) {
        entities.push({ ...def, marker: ch, x, y, id: `${zone.id}:${ch}` });
        cells.push(zone.base);
      } else {
        cells.push(ch);
      }
    }
    terrain.push(cells);
  });

  return {
    zone,
    width: zone.map[0].length,
    height: zone.map.length,
    terrain,
    entities,
    spawn,
    palette: zone.palette,
  };
}

export function tileAt(map, x, y) {
  if (x < 0 || y < 0 || y >= map.height || x >= map.width) return '#';
  return map.terrain[y][x];
}

export function isSolidTile(map, x, y) {
  return SOLID_TILES.has(tileAt(map, x, y));
}

/** Entity occupying a cell, if any (blocking or not). */
export function entityAt(map, x, y) {
  return map.entities.find((e) => e.x === x && e.y === y && !e.removed) || null;
}

/** Entities that physically stop the player until resolved. */
export const BLOCKING_KINDS = new Set(['gate', 'boss', 'npc', 'sign', 'chest', 'village', 'shrine']);

export function isBlocked(map, x, y, { openGates = new Set() } = {}) {
  if (isSolidTile(map, x, y)) return true;
  const e = entityAt(map, x, y);
  if (!e) return false;
  if (e.kind === 'gate') return !openGates.has(e.marker);
  return BLOCKING_KINDS.has(e.kind);
}

/**
 * Flood fill from the spawn. Used by tests to prove every map is completable
 * and by the minimap to grey out unreachable ground.
 * @param {object} opts.openGates markers to treat as passable
 */
export function reachable(map, { openGates = new Set(), from = null } = {}) {
  const start = from || map.spawn;
  const seen = new Set();
  const queue = [[start.x, start.y]];
  seen.add(`${start.x},${start.y}`);
  while (queue.length) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) continue;
      if (isSolidTile(map, nx, ny)) continue;
      const e = entityAt(map, nx, ny);
      if (e && e.kind === 'gate' && !openGates.has(e.marker)) { seen.add(key); continue; }
      seen.add(key);
      queue.push([nx, ny]);
    }
  }
  return seen;
}

export { MAP_W, MAP_H };
