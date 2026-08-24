/**
 * Rune Calls -- the limit breaks.
 *
 * A recovered rune is not just a thing you know, it is a thing you can *do*.
 * Every rune carries one special move, and every move is drawn from that
 * rune's real etymology: ㄅ comes from 勹, "to wrap", so ㄅ wraps you in cloth
 * and turns a blow; ㄆ comes from 攵, "to strike", so ㄆ hits. Learning the
 * mnemonic and learning the move are the same act.
 *
 * In battle, filling the Voice meter lets you call a rune by pressing its key.
 * That makes the reward for knowing a rune *another chance to prove you know
 * it*, under pressure, which is the whole design of this game in miniature.
 */

/** What a call can do. `power` scales with how well the player knows the rune. */
export const EFFECTS = {
  strike: { label: 'damage', color: '#e4564a',
            blurb: (p) => `Hits for ${p}.` },
  guard:  { label: 'guard', color: '#5aa9e6',
            blurb: () => 'Turns the next blow aside.' },
  mend:   { label: 'mend', color: '#7bc86c',
            blurb: (p) => `Restores ${p} heart${p === 1 ? '' : 's'}.` },
  still:  { label: 'stillness', color: '#b8a6d9',
            blurb: (p) => `Adds ${(p / 1000).toFixed(0)} seconds to the clock.` },
  reveal: { label: 'reveal', color: '#f5d15b',
            blurb: () => 'Answers this one for you.' },
  drain:  { label: 'drain', color: '#f08cb4',
            blurb: (p) => `Hits for ${p} and takes a heart back.` },
  surge:  { label: 'surge', color: '#f0913f',
            blurb: () => 'Doubles your next three hits.' },
};

/**
 * One call per rune. `hanzi` is usually the rune's own origin character, so the
 * move name and the mnemonic reinforce each other.
 */
export const SPECIALS = {
  // labials -- wrapping, striking, covering, boxing
  'ㄅ': { name: 'Wrapping', hanzi: '勹', effect: 'guard', blurb: 'Cloth goes round you and the blow slides off.' },
  'ㄆ': { name: 'Percussion', hanzi: '攵', effect: 'strike', blurb: 'The tap that is not a tap.' },
  'ㄇ': { name: 'Eaves', hanzi: '冂', effect: 'guard', blurb: 'A roof comes down over your head.' },
  'ㄈ': { name: 'Strongbox', hanzi: '匚', effect: 'mend', blurb: 'The box was full of something you needed.' },

  // alveolars -- the knife, the upset child, thereupon, strength
  'ㄉ': { name: 'Cleave', hanzi: '刀', effect: 'strike', blurb: 'One clean stroke, knife-first.' },
  'ㄊ': { name: 'Upended', hanzi: '𠫓', effect: 'still', blurb: 'Everything turns over. Nothing is in a hurry.' },
  'ㄋ': { name: 'Thereupon', hanzi: '乃', effect: 'surge', blurb: 'And then, and then, and then.' },
  'ㄌ': { name: 'Strength', hanzi: '力', effect: 'strike', blurb: 'The plain kind. It still works.' },

  // velars -- the ditch, the held breath, the cliff
  'ㄍ': { name: 'Ditchwater', hanzi: '巜', effect: 'drain', blurb: 'It runs downhill and takes something with it.' },
  'ㄎ': { name: 'Held Breath', hanzi: '丂', effect: 'still', blurb: 'Nobody moves until you let it out.' },
  'ㄏ': { name: 'Overhang', hanzi: '厂', effect: 'guard', blurb: 'A cliff leans out over you.' },

  // palatals -- entwining, the small stream, the downstroke
  'ㄐ': { name: 'Entwine', hanzi: '丩', effect: 'still', blurb: 'Two vines around its ankles.' },
  'ㄑ': { name: 'Streamlet', hanzi: '〈', effect: 'drain', blurb: 'Thin, cold, and going somewhere.' },
  'ㄒ': { name: 'Downstroke', hanzi: '丅', effect: 'strike', blurb: 'Everything below the line.' },

  // retroflex -- the sprout, the step, the reclining figure, the sun
  'ㄓ': { name: 'Sprout', hanzi: '㞢', effect: 'surge', blurb: 'It goes up, and it keeps going.' },
  'ㄔ': { name: 'Step', hanzi: '彳', effect: 'surge', blurb: 'One pace, then the next, then the next.' },
  'ㄕ': { name: 'Repose', hanzi: '尸', effect: 'mend', blurb: 'Lie down. Get up better.' },
  'ㄖ': { name: 'Sunstroke', hanzi: '日', effect: 'strike', blurb: 'The sun, brought down at an angle.' },

  // sibilants -- the tally, the seven, the private thing
  'ㄗ': { name: 'Tally', hanzi: '卩', effect: 'reveal', blurb: 'Someone already counted this for you.' },
  'ㄘ': { name: 'Seven', hanzi: '𠀁', effect: 'strike', blurb: 'Seven of something, all at once.' },
  'ㄙ': { name: 'Secret', hanzi: '厶', effect: 'reveal', blurb: 'Kept quietly, until it is useful.' },

  // medials -- one, five, the vessel
  'ㄧ': { name: 'One Stroke', hanzi: '一', effect: 'strike', blurb: 'The first character anyone learns.' },
  'ㄨ': { name: 'Five Fingers', hanzi: '㐅', effect: 'strike', blurb: 'Crossed, and closing.' },
  'ㄩ': { name: 'The Vessel', hanzi: '凵', effect: 'mend', blurb: 'An open cup. Something pours in.' },

  // simple finals
  'ㄚ': { name: 'Forked Branch', hanzi: '丫', effect: 'strike', blurb: 'Wide open, and swung hard.' },
  'ㄛ': { name: 'Exhale', hanzi: '𠀀', effect: 'mend', blurb: 'Out, slowly, and the ache goes with it.' },
  'ㄜ': { name: 'Second Breath', hanzi: 'ㄜ', effect: 'still', blurb: 'The same breath, unrounded, and longer.' },
  'ㄝ': { name: 'And Also', hanzi: '也', effect: 'surge', blurb: 'Never alone. Always one more.' },

  // diphthongs
  'ㄞ': { name: 'Last Branch', hanzi: '亥', effect: 'strike', blurb: 'The end of the cycle, swung like a gate.' },
  'ㄟ': { name: 'Drift', hanzi: '乁', effect: 'still', blurb: 'It moves. You do not have to.' },
  'ㄠ': { name: 'Coil', hanzi: '幺', effect: 'still', blurb: 'Silk wound tight and let go slowly.' },
  'ㄡ': { name: 'Right Hand', hanzi: '又', effect: 'drain', blurb: 'Reaches out. Comes back full.' },

  // nasals
  'ㄢ': { name: 'Blossom', hanzi: '𢎘', effect: 'mend', blurb: 'It opens, and the wound closes.' },
  'ㄣ': { name: 'Hidden', hanzi: '𠃉', effect: 'reveal', blurb: 'It was there the whole time.' },
  'ㄤ': { name: 'Bent Back', hanzi: '尢', effect: 'guard', blurb: 'Crooked, and harder to knock over.' },
  'ㄥ': { name: 'Bent Arm', hanzi: '𠃋', effect: 'strike', blurb: 'Elbow first. The hum carries.' },
  'ㄦ': { name: 'Running Legs', hanzi: '儿', effect: 'surge', blurb: 'The bottom half of a child, going.' },

  // tones -- the five roofs
  tone1: { name: 'Level Tone', hanzi: 'ˉ', effect: 'still', blurb: 'Flat, high, and it does not stop.' },
  tone2: { name: 'Rising', hanzi: 'ˊ', effect: 'surge', blurb: 'Up, and up, and up.' },
  tone3: { name: 'The Dip', hanzi: 'ˇ', effect: 'mend', blurb: 'Down to the bottom, then back.' },
  tone4: { name: 'Falling', hanzi: 'ˋ', effect: 'strike', blurb: 'All the way down, like a door.' },
  tone5: { name: 'The Light One', hanzi: '˙', effect: 'reveal', blurb: 'Barely lands. Changes everything.' },
};

/** Voice needed to call a rune, and how much each answer gives. */
export const VOICE_MAX = 100;
export const VOICE_PER_CORRECT = 22;
export const VOICE_PER_FAST = 34;
export const VOICE_ON_FIZZLE = 40;   // what you keep if you call a rune you do not own

/**
 * Resolve a call into concrete numbers.
 * @param {string} runeId
 * @param {number} strength 0..1 mastery of that rune
 * @param {number} atk player's brush damage
 */
export function resolveCall(runeId, strength = 0, atk = 1) {
  const special = SPECIALS[runeId];
  if (!special) return null;
  const s = Math.max(0, Math.min(1, strength));
  switch (special.effect) {
    case 'strike': return { ...special, power: atk + 2 + Math.round(s * 4) };
    case 'drain': return { ...special, power: atk + 1 + Math.round(s * 3), heal: 1 };
    case 'mend': return { ...special, power: 1 + Math.round(s * 2) };
    case 'still': return { ...special, power: 3000 + Math.round(s * 4000) };
    case 'guard': return { ...special, power: 1 };
    case 'reveal': return { ...special, power: 1 };
    case 'surge': return { ...special, power: 3 };
    default: return { ...special, power: 1 };
  }
}

/** Human sentence describing what a call will do, for the Spellbook. */
export function describeCall(runeId, strength = 0, atk = 1) {
  const call = resolveCall(runeId, strength, atk);
  if (!call) return '';
  return EFFECTS[call.effect].blurb(call.power);
}
