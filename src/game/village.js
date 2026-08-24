/**
 * Villages, built as pseudo-zones.
 *
 * A village reuses the whole overworld — camera, walking, dialog, rendering —
 * by presenting itself as a zone-shaped object. That keeps one movement and
 * rendering implementation instead of two, and means a fix to how NPCs work
 * fixes them everywhere.
 *
 * The shape comes from a layout template (villageLayouts.js), the content from
 * the rune's village (villages.js), and the colors from the region it sits in,
 * so ㄅ's village looks like Bo Harbor and ㄩ's looks like the Moon Cistern.
 */

import { LAYOUTS } from '../data/villageLayouts.js';
import { VILLAGES, villagerLines } from '../data/villages.js';
import { runeById } from '../data/zhuyin.js';

/** Gifts left in village chests, cycled so no two neighbours give the same thing. */
const GIFTS = ['tea', 'ink', 'charm', 'ink', 'tea'];

/**
 * Build the zone-shaped object for one rune's village.
 * @param {string} runeId
 * @param {object} region the zone this village sits inside
 */
export function makeVillageZone(runeId, region) {
  const village = VILLAGES[runeId];
  const rune = runeById(runeId);
  if (!village || !rune) return null;
  const layout = LAYOUTS[village.layout];
  if (!layout) return null;

  const glyph = rune.glyph || rune.display || 'ˉ';
  const giftIndex = Math.abs(hash(runeId)) % GIFTS.length;

  const npc = (index) => {
    const [name, hanzi] = village.npcs[index];
    return {
      kind: 'npc',
      speaker: 'villager',
      name: `${name}  ${hanzi}`,
      lines: villagerLines(runeId, index),
    };
  };

  return {
    id: `village:${runeId}`,
    isVillage: true,
    rune: runeId,
    name: village.name,
    hanzi: village.hanzi,
    subtitle: village.trade,
    teaches: [],
    tones: [],
    drills: null,
    palette: region.palette,
    foeTint: region.foeTint,
    base: layout.base,
    map: layout.map,
    reward: null,
    legend: {
      '1': npc(0),
      '2': npc(1),
      '3': npc(2),
      X: { kind: 'shrine', rune: runeId, glyph },
      S: { kind: 'sign', text: village.sign },
      C: { kind: 'chest', item: GIFTS[giftIndex] },
      P: { kind: 'exit' },
    },
  };
}

/** Stable small hash, so a village always offers the same gift. */
function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return h;
}
