/**
 * Terrain tiles, generated rather than hand-drawn.
 *
 * A tile is mostly texture, so four procedural variants per terrain type --
 * picked by a hash of the tile's map position -- look better and weigh less
 * than four hand-authored ones. Water gets three animation frames.
 *
 * Everything is baked once per (type, palette, variant) into a 16x16 canvas.
 */

import { TILE, TERRAIN_PALETTES } from './pixel.js';

const cache = new Map();

/** Cheap stable hash so a given map cell always picks the same variant. */
export function tileHash(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >>> 13)) * 1274126177;
  return (h ^ (h >>> 16)) >>> 0;
}

function px(c, x, y, color) {
  c.fillStyle = color;
  c.fillRect(x, y, 1, 1);
}

function fill(c, color) {
  c.fillStyle = color;
  c.fillRect(0, 0, TILE, TILE);
}

/** Deterministic speckle pass so variants differ but never look random-noisy. */
function speckle(c, color, seed, count) {
  let s = seed >>> 0;
  for (let i = 0; i < count; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const x = s % TILE;
    s = (s * 1664525 + 1013904223) >>> 0;
    const y = s % TILE;
    px(c, x, y, color);
  }
}

function shade(hex, amount) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function drawTile(type, pal, variant) {
  const cv = document.createElement('canvas');
  cv.width = TILE; cv.height = TILE;
  const c = cv.getContext('2d');
  const seed = variant * 7919 + type.charCodeAt(0) * 104729;

  switch (type) {
    case '.': // packed dirt
      fill(c, pal.base);
      speckle(c, pal.base2, seed, 14);
      speckle(c, shade(pal.base, 14), seed + 11, 6);
      break;

    case ',': // grass
      fill(c, pal.grass);
      speckle(c, pal.grass2, seed, 18);
      for (let i = 0; i < 3; i++) {
        const gx = (seed >> (i * 3)) % (TILE - 2) + 1;
        const gy = (seed >> (i * 5)) % (TILE - 3) + 2;
        px(c, gx, gy, shade(pal.grass, 26));
        px(c, gx, gy - 1, shade(pal.grass, 26));
      }
      break;

    case '_': // sand
      fill(c, pal.base);
      speckle(c, pal.base2, seed, 10);
      for (let x = 0; x < TILE; x++) {
        if ((x + variant) % 6 === 0) px(c, x, (variant * 3 + x) % TILE, shade(pal.base, -14));
      }
      break;

    case '=': // planks / bridge
      fill(c, pal.solid);
      for (let y = 0; y < TILE; y++) {
        if (y % 5 === 0) { c.fillStyle = pal.solid2; c.fillRect(0, y, TILE, 1); }
      }
      c.fillStyle = shade(pal.solid, 18);
      c.fillRect(0, 1, TILE, 1);
      c.fillRect(0, 6, TILE, 1);
      break;

    case '#': { // brick wall
      fill(c, pal.solid);
      c.fillStyle = pal.solid2;
      for (let y = 0; y < TILE; y += 5) c.fillRect(0, y, TILE, 1);
      for (let y = 0; y < TILE; y += 5) {
        const offset = ((y / 5) % 2) * 8;
        c.fillRect((offset + 7) % TILE, y, 1, 5);
      }
      c.fillStyle = shade(pal.solid, 16);
      c.fillRect(0, 1, TILE, 1);
      break;
    }

    case 'T': { // tree -- the canopy leans one pixel per variant, so cycling
                //          variants makes a whole forest sway together
      fill(c, pal.grass);
      speckle(c, pal.grass2, seed, 10);
      const lean = (variant % 2) ? 1 : 0;
      c.fillStyle = '#5a3722';
      c.fillRect(7, 11, 3, 5);
      c.fillStyle = pal.tree;
      c.fillRect(3 + lean, 2, 11, 9);
      c.fillRect(2 + lean, 4, 13, 5);
      c.fillStyle = shade(pal.tree, 24);
      c.fillRect(4 + lean, 3, 5, 3);
      c.fillStyle = shade(pal.tree, -22);
      c.fillRect(9 + lean, 8, 4, 3);
      c.fillStyle = '#0b0a11';
      c.fillRect(3 + lean, 1, 11, 1);
      break;
    }

    case '~': { // water, `variant` doubles as animation frame
      fill(c, pal.water);
      c.fillStyle = pal.water2;
      for (let y = 0; y < TILE; y += 4) c.fillRect(0, y, TILE, 1);
      c.fillStyle = shade(pal.water, 30);
      const off = (variant * 5) % TILE;
      c.fillRect(off, 2, 4, 1);
      c.fillRect((off + 8) % TILE, 9, 3, 1);
      c.fillRect((off + 4) % TILE, 13, 2, 1);
      break;
    }

    case '^': { // crag
      fill(c, pal.solid);
      c.fillStyle = pal.solid2;
      c.fillRect(0, 0, TILE, 2);
      c.beginPath();
      c.fillRect(2, 4, 5, 4);
      c.fillRect(9, 7, 5, 5);
      c.fillStyle = shade(pal.solid, 22);
      c.fillRect(3, 3, 4, 1);
      c.fillRect(10, 6, 4, 1);
      speckle(c, shade(pal.solid, -18), seed, 8);
      break;
    }

    case '%': { // broken masonry -- SOLID, so it has to read as a wall and not
                //                    as a floor with some bricks lying on it
      fill(c, pal.solid2);
      c.fillStyle = pal.solid;
      // irregular blocks, offset per variant so a ruin wall is never a grid
      const blocks = [
        [0, 0, 7, 4], [8, 0, 8, 4],
        [0, 5, 5, 5], [6, 5, 10, 5],
        [0, 11, 9, 5], [10, 11, 6, 5],
      ];
      blocks.forEach(([bx, by, bw, bh], i) => {
        const jitter = (variant + i) % 2;
        c.fillRect(bx + jitter, by, bw - 1, bh - 1);
      });
      c.fillStyle = shade(pal.solid, 20);
      c.fillRect(1, 1, 5, 1);
      c.fillRect(7, 6, 7, 1);
      c.fillStyle = shade(pal.solid, -26);
      c.fillRect(0, 4, TILE, 1);
      c.fillRect(0, 10, TILE, 1);
      speckle(c, shade(pal.solid, -14), seed, 6);
      break;
    }

    case 'o': { // pillar
      fill(c, pal.base);
      c.fillStyle = pal.solid;
      c.fillRect(3, 0, 10, TILE);
      c.fillStyle = pal.solid2;
      c.fillRect(3, 0, 1, TILE);
      c.fillRect(12, 0, 1, TILE);
      c.fillStyle = shade(pal.solid, 20);
      c.fillRect(5, 0, 2, TILE);
      c.fillStyle = pal.solid2;
      c.fillRect(2, 0, 12, 2);
      c.fillRect(2, 14, 12, 2);
      break;
    }

    case '"': { // reeds / shallow marsh
      fill(c, pal.base);
      speckle(c, pal.base2, seed, 8);
      c.fillStyle = pal.grass2;
      for (let i = 0; i < 4; i++) {
        const rx = (seed >> (i * 4)) % (TILE - 1);
        const rh = 4 + ((seed >> (i * 2)) % 5);
        c.fillRect(rx, TILE - rh, 1, rh);
      }
      break;
    }

    case '*': { // flowers
      fill(c, pal.grass);
      speckle(c, pal.grass2, seed, 12);
      const colors = ['#f5d15b', '#f08cb4', '#ded3f2'];
      for (let i = 0; i < 3; i++) {
        const fx = 2 + ((seed >> (i * 5)) % (TILE - 4));
        const fy = 3 + ((seed >> (i * 3)) % (TILE - 6));
        c.fillStyle = colors[(variant + i) % colors.length];
        c.fillRect(fx, fy, 2, 2);
      }
      break;
    }

    default:
      fill(c, pal.base);
  }
  return cv;
}

/**
 * Get a baked tile.
 * @param {string} type   terrain character
 * @param {string} paletteName key of TERRAIN_PALETTES
 * @param {number} variant 0..3 (water uses 0..2 as animation frames)
 */
export function tile(type, paletteName, variant = 0) {
  const key = `${type}|${paletteName}|${variant}`;
  if (cache.has(key)) return cache.get(key);
  const pal = TERRAIN_PALETTES[paletteName] || TERRAIN_PALETTES.harbor;
  const cv = drawTile(type, pal, variant);
  cache.set(key, cv);
  return cv;
}
