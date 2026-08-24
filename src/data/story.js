/**
 * Narrative content: characters, cutscenes, and the running plot.
 *
 * Text lives here and nowhere else. Zones (src/data/worlds.js) refer to
 * cutscenes by id so the writing can be edited without touching level design.
 *
 * Voice guide: dry, warm, a little wry. The player is an adult who is here to
 * learn something real -- never talk down, never gush. Keep lines under ~90
 * characters so they fit two to a dialog box.
 */

export const CHARACTERS = {
  ink: {
    name: 'Little Ink',
    hanzi: '小墨',
    color: '#2b2b3a',
    blurb: 'A drop of living ink that escaped the Lexicon. Talks too much. Usually right.',
  },
  zhu: {
    name: 'Master Zhù',
    hanzi: '注師',
    color: '#c9a227',
    blurb: 'Last keeper of the Great Lexicon. Has been waiting a long time for an apprentice.',
  },
  lin: {
    name: 'Lin Fasthand',
    hanzi: '林快手',
    color: '#e06c4f',
    blurb: 'A courier who types faster than anyone alive and will not let you forget it.',
  },
  hush: {
    name: 'The Hush',
    hanzi: '無聲',
    color: '#6b4c8a',
    blurb: 'It is not a monster. It is the absence where a sound used to be.',
  },
  player: {
    name: 'You',
    hanzi: '學徒',
    color: '#4fb3a5',
    blurb: 'An apprentice scribe with an empty brush and no idea what is coming.',
  },
};

/**
 * A cutscene is a list of lines. `speaker` is a key of CHARACTERS, or null for
 * narration. `art` optionally names a full-screen pixel scene.
 */
export const CUTSCENES = {
  intro: {
    title: 'The Shattered Script',
    art: 'shore',
    lines: [
      { speaker: null, text: 'Long ago every word in these islands had a sound, and every sound had a shape.' },
      { speaker: null, text: 'Thirty-seven shapes. They were kept in the Great Lexicon, at the center of the sea.' },
      { speaker: null, text: 'Then the Hush came, and the Lexicon broke, and the shapes scattered like sparks.' },
      { speaker: null, text: 'Now the islands are full of people who open their mouths and nothing comes out.' },
      { speaker: null, text: 'You wash ashore at Bo Harbor with a brush, no ink, and a letter you cannot read.' },
      { speaker: 'ink', text: 'Oh good, you are awake. I was going to have to drip on you.' },
      { speaker: 'ink', text: "I'm Little Ink. I fell out of the Lexicon when it broke. You're a scribe, yes?" },
      { speaker: 'player', text: '...Apprentice.' },
      { speaker: 'ink', text: 'Close enough. Pick up a rune. Any rune. Let us find out what you can do.' },
    ],
  },

  zone1_open: {
    title: 'Bo Harbor',
    lines: [
      { speaker: 'ink', text: 'Bo Harbor. Fishing town. Nobody here has said a word in eleven years.' },
      { speaker: 'ink', text: 'The runes on the ground still hum. Step on one and it will teach you its name.' },
      { speaker: 'ink', text: 'Then you must learn where it LIVES -- every rune sits on one key of the old board.' },
      { speaker: 'ink', text: 'Learn the key and the rune answers to you. That is the whole art. Go on.' },
    ],
  },
  zone1_boss: {
    lines: [
      { speaker: null, text: 'Something in the fog wears four stolen runes like fishhooks through its coat.' },
      { speaker: 'ink', text: 'A Mute. It ate the harbor\'s voice. Strike the runes and it has to give them back.' },
    ],
  },
  zone1_close: {
    lines: [
      { speaker: null, text: 'The Mute comes apart. Four runes drop onto the boards, warm as coals.' },
      { speaker: null, text: 'An old woman on the dock says "ㄅㄚˋ" -- father -- and starts to cry.' },
      { speaker: 'ink', text: 'Eleven years. Four runes. Thirty-three to go.' },
    ],
  },

  zone2_open: {
    title: 'Knife Terrace',
    lines: [
      { speaker: 'zhu', text: 'So. An apprentice. I felt the harbor start talking again.' },
      { speaker: 'zhu', text: 'I am Zhù, and I kept the Lexicon badly. Now I keep this terrace instead.' },
      { speaker: 'zhu', text: 'Here you learn the tongue-runes -- and the tones. Four rooftops on one house.' },
      { speaker: 'zhu', text: 'Change the roof and you change the house. ㄇㄚ is mother. ㄇㄚˇ is a horse.' },
      { speaker: 'zhu', text: 'Confuse them at dinner and you will hear about it.' },
    ],
  },
  zone2_close: {
    lines: [
      { speaker: 'zhu', text: 'Good. You are slow, but you are not guessing. Slow and certain beats fast and wrong.' },
      { speaker: 'zhu', text: 'For now.' },
    ],
  },

  zone3_open: {
    title: 'Cliffside Kilns',
    lines: [
      { speaker: 'ink', text: 'Kilns. They fired the clay tablets here -- one rune per tablet, ten thousand tablets.' },
      { speaker: 'ink', text: 'The throat-runes are baked into these walls. ㄍ, ㄎ, ㄏ. All made in the back of the mouth.' },
      { speaker: 'lin', text: 'Hey. New scribe. You are standing in my delivery route.' },
      { speaker: 'lin', text: 'Lin Fasthand. Eight hundred characters a minute. Want to race?' },
    ],
  },
  zone3_close: {
    lines: [
      { speaker: 'lin', text: 'Not bad. You still look at your hands, though. Stop that.' },
      { speaker: 'lin', text: 'The board does not move. Your fingers should already know.' },
    ],
  },

  zone4_open: {
    title: 'Vine Pagoda',
    lines: [
      { speaker: 'zhu', text: 'Three runes live in this pagoda and they never travel alone.' },
      { speaker: 'zhu', text: 'ㄐ, ㄑ, ㄒ. They always take ㄧ or ㄩ with them. Always. No exceptions.' },
      { speaker: 'zhu', text: 'And here you meet ㄧ, the first of the three medials -- the runes that go in the middle.' },
      { speaker: 'ink', text: 'A rune sandwich. Initial, medial, final. I have been waiting to say that.' },
    ],
  },
  zone4_close: {
    lines: [
      { speaker: 'zhu', text: 'You have a middle now. Syllables can be three runes deep. The words get real from here.' },
    ],
  },

  zone5_open: {
    title: 'Retroflex Ruins',
    lines: [
      { speaker: null, text: 'The pillars here are carved with tongues -- every one of them curled backward.' },
      { speaker: 'ink', text: 'ㄓ ㄔ ㄕ ㄖ. Curl your tongue up and back until it nearly touches the roof.' },
      { speaker: 'ink', text: 'Everyone gets these wrong for about a year. You get an afternoon. Sorry.' },
    ],
  },
  zone5_close: {
    lines: [
      { speaker: 'zhu', text: 'The ruins are quiet in a good way now. Listen -- someone is reading aloud.' },
    ],
  },

  zone6_open: {
    title: 'Salt Flats',
    lines: [
      { speaker: 'lin', text: 'Careful. Out here the flat sibilants hiss. ㄗ ㄘ ㄙ -- tongue down, no curl.' },
      { speaker: 'lin', text: 'Mix them up with the curled ones and the salt eats your paper. Metaphorically.' },
      { speaker: 'lin', text: 'Mostly metaphorically.' },
    ],
  },
  zone6_close: {
    lines: [
      { speaker: 'lin', text: 'Twenty-one initials. All of them. That is the hard half done.' },
      { speaker: 'lin', text: 'Race me at the temple when you get there. I will even let you warm up.' },
    ],
  },

  zone7_open: {
    title: 'Nasal Heights',
    lines: [
      { speaker: 'zhu', text: 'Up here the wind hums through the rock. That hum is ㄤ and ㄥ.' },
      { speaker: 'zhu', text: 'Close the sound at the tongue tip, or close it at the back. Two different words.' },
      { speaker: 'zhu', text: 'ㄦ stands alone -- the only rune that is a whole word by itself. And ㄨ joins the middle.' },
    ],
  },
  zone7_close: {
    lines: [
      { speaker: 'zhu', text: 'Thirty-five. Two left, and they are hiding in a well.' },
    ],
  },

  zone8_open: {
    title: 'Moon Cistern',
    lines: [
      { speaker: 'ink', text: 'The last two. ㄩ hides in the water and ㄝ hides inside other runes.' },
      { speaker: 'ink', text: 'For ㄩ: say "ee". Now round your lips like you are about to whistle. Do not move your tongue.' },
      { speaker: 'ink', text: 'That is it. That is the whole trick. French people find this deeply unfair.' },
    ],
  },
  zone8_close: {
    lines: [
      { speaker: null, text: 'Thirty-seven runes turn slowly above the cistern, and the water reflects a road.' },
      { speaker: 'zhu', text: 'The shapes are yours. But the Hush still holds the tones, and shapes without tones are noise.' },
    ],
  },

  zone9_open: {
    title: 'Tone Temple',
    lines: [
      { speaker: 'zhu', text: 'Five tones. High, rising, dipping, falling, and the light one that barely lands.' },
      { speaker: 'zhu', text: 'The Hush locked them in the bells. Ring a bell and it will make you prove you can hear.' },
      { speaker: 'lin', text: 'I have been stuck on the fourth bell for two years. No pressure.' },
    ],
  },
  zone9_close: {
    lines: [
      { speaker: null, text: 'The last bell rings and does not stop ringing. Somewhere far off, a door unlocks.' },
      { speaker: 'lin', text: 'Two years. You did it in an afternoon. I hate you. Go, go.' },
    ],
  },

  zone10_open: {
    title: 'The Great Lexicon',
    lines: [
      { speaker: null, text: 'The Lexicon floats in pieces, each shard a page, each page missing its sounds.' },
      { speaker: 'hush', text: '...' },
      { speaker: 'hush', text: 'You have collected shapes. Shapes are easy. Shapes are decoration.' },
      { speaker: 'hush', text: 'Say something that MEANS something. Go on. I will wait. I am good at waiting.' },
      { speaker: 'zhu', text: 'Whole words now, apprentice. Initial, medial, final, tone. Write the sentence.' },
    ],
  },
  zone10_close: {
    lines: [
      { speaker: null, text: 'You write the last sentence. The Hush has nowhere left to be quiet.' },
      { speaker: 'hush', text: 'I was only ever the space between two people who could not speak.' },
      { speaker: null, text: 'It goes out like a lamp. The Lexicon knits itself back into a book.' },
      { speaker: 'zhu', text: 'Thirty-seven runes and five tones. You can write anything anyone here can say.' },
      { speaker: 'ink', text: 'So. Want to learn to read?' },
      { speaker: null, text: 'THE END -- for now. The Dojo is open, and every rune remembers you.' },
    ],
  },
};

/** Flavor shown on the title screen, rotated at random. */
export const TAGLINES = [
  'Thirty-seven runes. One keyboard. No mercy.',
  'Learn to type Chinese the way Taiwan actually types it.',
  'ㄅㄆㄇㄈ is not the alphabet song. It is a map.',
  'The board does not move. Your fingers should already know.',
];
