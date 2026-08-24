/**
 * The pixel layer.
 *
 * Everything is drawn into a small back buffer (320x192 by default) and then
 * blown up by an integer factor with smoothing off, which is what makes the
 * result look like a real low-resolution game instead of a smooth vector one.
 * Nothing in the game should ever draw at screen resolution.
 *
 * Text is rendered through `pixelText`, which renders once into a scratch
 * canvas, hard-thresholds the alpha so there are no grey fringes, caches the
 * result, and blits it. That is also how zhuyin and hanzi get a pixel look
 * without shipping a single font file.
 */

export const BASE_W = 320;
export const BASE_H = 192;
export const TILE = 16;

/** Shared sprite palette. Sprite strings index into this by character. */
export const PAL = {
  '.': null,            // transparent
  '0': '#0b0a11',       // outline
  '1': '#241f33',
  '2': '#3f3557',
  '3': '#6a5b8c',
  '4': '#a08fc4',
  '5': '#ded3f2',
  w: '#ffffff',
  k: '#000000',
  s: '#f0c9a0',        // skin
  S: '#c08a5e',        // skin shadow
  n: '#8a5a3b',        // wood / brown
  N: '#5a3722',
  r: '#e4564a',
  R: '#8f2b2b',
  o: '#f0913f',
  O: '#a8541c',
  y: '#f5d15b',
  Y: '#b3872a',
  g: '#7bc86c',
  G: '#3c7a3c',
  t: '#4fd0c0',
  T: '#26786f',
  b: '#5aa9e6',
  B: '#2c5f9e',
  p: '#f08cb4',
  P: '#a04070',
  u: '#b8a6d9',        // pale violet
  U: '#6b4c8a',
  e: '#cfd6e6',        // pale steel
  E: '#7d8598',
};

/** Terrain palettes, one per zone mood. */
export const TERRAIN_PALETTES = {
  harbor:  { base: '#d9c9a3', base2: '#c8b78e', grass: '#7fae63', grass2: '#6b9a52', water: '#3f7fbf', water2: '#2f629b', solid: '#8c7a5c', solid2: '#6d5c42', tree: '#3c7a3c', accent: '#f5d15b' },
  terrace: { base: '#8fc06a', base2: '#7cae59', grass: '#8fc06a', grass2: '#7cae59', water: '#4f9fd0', water2: '#3a7ba8', solid: '#7a6a52', solid2: '#5b4d3a', tree: '#2f6b34', accent: '#f0913f' },
  kiln:    { base: '#b58b6a', base2: '#a17a5b', grass: '#967b52', grass2: '#84693f', water: '#c86a3a', water2: '#a04d24', solid: '#6d5a4c', solid2: '#513f34', tree: '#6b5a35', accent: '#f5a04b' },
  pagoda:  { base: '#c4b096', base2: '#b09c80', grass: '#79a05a', grass2: '#628a45', water: '#4f9fd0', water2: '#3a7ba8', solid: '#8a4a3a', solid2: '#63332a', tree: '#2f6b34', accent: '#e4564a' },
  ruins:   { base: '#9a9280', base2: '#867e6c', grass: '#6f8a56', grass2: '#5c7546', water: '#4a7a8c', water2: '#365b6b', solid: '#6b6455', solid2: '#4d473c', tree: '#48663a', accent: '#a08fc4' },
  salt:    { base: '#e6e0d0', base2: '#d3ccb9', grass: '#b9c9a0', grass2: '#a3b58a', water: '#7fc4c4', water2: '#5a9c9c', solid: '#a8a08c', solid2: '#867e6c', tree: '#7a8a5a', accent: '#4fd0c0' },
  heights: { base: '#8a93a8', base2: '#767f94', grass: '#6f8a70', grass2: '#5b7460', water: '#5aa9e6', water2: '#3d81b8', solid: '#5c6478', solid2: '#434a5c', tree: '#3c6b52', accent: '#ded3f2' },
  cistern: { base: '#5f6b8a', base2: '#4e5872', water: '#2f4f8c', water2: '#233c6b', grass: '#4a6b7a', grass2: '#3a5764', solid: '#3f4761', solid2: '#2c334a', tree: '#2f5a52', accent: '#a08fc4' },
  temple:  { base: '#c2a878', base2: '#ae9564', grass: '#8fae6a', grass2: '#7a9955', water: '#4f9fd0', water2: '#3a7ba8', solid: '#8f4a3a', solid2: '#6a3229', tree: '#3f6b3a', accent: '#f5d15b' },
  lexicon: { base: '#2f2a44', base2: '#262138', grass: '#3a3454', grass2: '#302a48', water: '#4a3f7a', water2: '#372e5e', solid: '#4a4270', solid2: '#352e52', tree: '#3a3454', accent: '#f5d15b' },
};

/** Create the back buffer and a presenter that scales it to the visible canvas. */
export function createScreen(canvas, w = BASE_W, h = BASE_H) {
  const buffer = document.createElement('canvas');
  buffer.width = w;
  buffer.height = h;
  const ctx = buffer.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;
  const out = canvas.getContext('2d', { alpha: false });
  out.imageSmoothingEnabled = false;

  let scale = 1;

  function resize(availW, availH, maxScale = 6) {
    const s = Math.max(1, Math.min(maxScale, Math.floor(Math.min(availW / w, availH / h))));
    scale = s;
    canvas.width = w * s;
    canvas.height = h * s;
    canvas.style.width = `${w * s}px`;
    canvas.style.height = `${h * s}px`;
    const c = canvas.getContext('2d');
    c.imageSmoothingEnabled = false;
    return s;
  }

  function present() {
    out.imageSmoothingEnabled = false;
    out.drawImage(buffer, 0, 0, w, h, 0, 0, canvas.width, canvas.height);
  }

  return { ctx, buffer, canvas, w, h, resize, present, get scale() { return scale; } };
}

// --- sprites --------------------------------------------------------------

const spriteCache = new Map();

/**
 * Bake a sprite (array of equal-length strings indexing PAL) into a canvas.
 * `recolor` swaps palette entries for variants, e.g. { r: '#00ff00' }.
 */
export function bakeSprite(rows, recolor = null, key = null) {
  const cacheKey = key || (rows.join('|') + JSON.stringify(recolor));
  if (spriteCache.has(cacheKey)) return spriteCache.get(cacheKey);
  const h = rows.length;
  const w = rows[0].length;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  const pal = recolor ? { ...PAL, ...recolor } : PAL;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      const color = pal[ch];
      if (!color) continue;
      c.fillStyle = color;
      c.fillRect(x, y, 1, 1);
    }
  }
  spriteCache.set(cacheKey, cv);
  return cv;
}

/** Draw a baked sprite. `flip` mirrors horizontally, for left/right walking. */
export function drawSprite(ctx, sprite, x, y, { flip = false, alpha = 1, scale = 1 } = {}) {
  if (!sprite) return;
  const px = Math.round(x);
  const py = Math.round(y);
  ctx.save();
  if (alpha !== 1) ctx.globalAlpha = alpha;
  if (flip) {
    ctx.translate(px + sprite.width * scale, py);
    ctx.scale(-scale, scale);
    ctx.drawImage(sprite, 0, 0);
  } else {
    ctx.drawImage(sprite, px, py, sprite.width * scale, sprite.height * scale);
  }
  ctx.restore();
}

// --- text -----------------------------------------------------------------

const textCache = new Map();
let scratch = null;

const FONT_STACK = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC",' +
  '"Hiragino Sans",system-ui,sans-serif';

/**
 * Render a string into a hard-edged pixel bitmap.
 * Antialiased pixels are snapped on or off so upscaling stays crunchy.
 */
export function pixelText(text, { size = 8, color = '#ffffff', bold = false, font = null } = {}) {
  const key = `${text}|${size}|${color}|${bold}|${font || ''}`;
  if (textCache.has(key)) return textCache.get(key);
  if (!scratch) {
    scratch = document.createElement('canvas');
  }
  const fontSpec = `${bold ? 'bold ' : ''}${size}px ${font || FONT_STACK}`;
  const sctx = scratch.getContext('2d', { willReadFrequently: true });
  sctx.font = fontSpec;
  const metrics = sctx.measureText(text);
  const w = Math.max(1, Math.ceil(metrics.width) + 2);
  const h = Math.ceil(size * 1.4) + 2;
  scratch.width = w; scratch.height = h;
  const c = scratch.getContext('2d', { willReadFrequently: true });
  c.clearRect(0, 0, w, h);
  c.font = fontSpec;
  c.textBaseline = 'top';
  c.fillStyle = '#ffffff';
  c.fillText(text, 1, 1);

  const img = c.getImageData(0, 0, w, h);
  const data = img.data;
  const rgb = hexToRgb(color);
  for (let i = 0; i < data.length; i += 4) {
    const on = data[i + 3] >= 110;
    data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2];
    data[i + 3] = on ? 255 : 0;
  }
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  cv.getContext('2d').putImageData(img, 0, 0);
  textCache.set(key, cv);
  return cv;
}

/**
 * Does this browser have a font that can draw bopomofo at all?
 *
 * Measured by comparing a real rune against a private-use codepoint no font
 * defines: if they come out the same width, both are the "missing glyph" box
 * and the player is about to see tofu instead of a game.
 */
let fontSupport = null;

export function hasZhuyinFont() {
  if (fontSupport !== null) return fontSupport;
  try {
    const cv = document.createElement('canvas');
    const c = cv.getContext('2d');
    c.font = `32px ${FONT_STACK}`;
    const rune = c.measureText('ㄅ').width;
    const notdef = c.measureText('\uE000').width;
    fontSupport = Math.abs(rune - notdef) > 0.5 && rune > 0;
  } catch {
    fontSupport = true;   // if we cannot tell, do not nag
  }
  return fontSupport;
}

export function drawText(ctx, text, x, y, opts = {}) {
  const bmp = pixelText(text, opts);
  const align = opts.align || 'left';
  const dx = align === 'center' ? x - Math.floor(bmp.width / 2)
    : align === 'right' ? x - bmp.width : x;
  ctx.drawImage(bmp, Math.round(dx), Math.round(y));
  return bmp.width;
}

export function textWidth(text, opts = {}) {
  return pixelText(text, opts).width;
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

// --- primitives -----------------------------------------------------------

export function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function frame(ctx, x, y, w, h, { fill = '#181426', border = '#ded3f2', shadow = '#0b0a11' } = {}) {
  if (shadow) rect(ctx, x + 2, y + 2, w, h, shadow);
  rect(ctx, x, y, w, h, border);
  rect(ctx, x + 1, y + 1, w - 2, h - 2, fill);
}

/** A filled circle, drawn a scanline at a time so it stays pixel-crisp. */
export function circle(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
    if (!half) continue;
    ctx.fillRect(Math.round(cx - half), Math.round(cy + dy), half * 2, 1);
  }
}

/** A dithered 50% checkerboard, for shadows and fog. */
export function dither(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  for (let py = 0; py < h; py++) {
    for (let px = (py % 2); px < w; px += 2) {
      ctx.fillRect(Math.round(x + px), Math.round(y + py), 1, 1);
    }
  }
}
