/**
 * The forty-two villages.
 *
 * One per rune. Each village's trade comes from the rune's real origin
 * character -- ㄅ is from 勹, "to wrap", so ㄅ's village is a street of porters
 * who wrap everything twice -- which means the flavor and the mnemonic are the
 * same thing. A player who remembers the goat that did not enjoy being wrapped
 * remembers 勹, and remembers ㄅ.
 *
 * What is authored here is FLAVOR: the village, its trade, its three
 * neighbours, its notice board, the line spoken when the trophy is won.
 *
 * What is NOT authored here is TEACHING. The sound, the key and the origin are
 * generated from src/data/zhuyin.js when the dialog is built (see
 * `villagerLines`), so a correction to a rune's data corrects every village
 * that mentions it, and no line can ever drift out of step with the facts.
 */

import { runeById } from './zhuyin.js';
import { SPECIALS } from './specials.js';
import { exampleWordFor } from './vocabulary.js';

const v = (name, hanzi, layout, trade, npcs, sign, trophy) =>
  ({ name, hanzi, layout, trade, npcs, sign, trophy });

export const VILLAGES = {
  // ---- labials: wrapping, striking, covering, boxing ----------------------
  'ㄅ': v('Bundle Row', '勹街', 'market',
    'porters who wrap everything they carry, and then wrap it again',
    [['Old Bao', '包伯', 'I have wrapped fish, lamps, and once a goat. The goat did not enjoy it.'],
     ['Knot', '結妹', 'Everything leaves here in cloth. Even the complaints.'],
     ['The Weigher', '秤公', 'Argue with me before it is wrapped. After, it is too late.']],
    'BUNDLE ROW — all goods wrapped. No goods opened.',
    'Every porter sets down their load at once, and the shrine lets go of its rune.'),

  'ㄆ': v('Hammerfall', '攵村', 'highland',
    'smiths who tap instead of swinging, because the metal listens better',
    [['Little Tap', '小敲', 'Anyone can hit a thing. The trick is hitting it once.'],
     ['Bellows', '風婆', 'Listen. Puff. That is the whole difference, and it is everything.'],
     ['The Quiet Smith', '啞匠', 'I lost my voice eleven years ago. My hammer still has one.']],
    'HAMMERFALL — one strike per nail. Repeat offenders pay double.',
    'The forge rings once, cleanly, and something in the shrine gives way.'),

  'ㄇ': v('Under-Roof', '冂鎮', 'green',
    'one enormous roof, and every house built underneath it',
    [['Ma of the Rafters', '梁媽', 'We put the roof up first. The houses came later, and knew their place.'],
     ['Thatch', '茅生', 'It never rains here. It rains up there, which is not the same.'],
     ['The Roofer', '蓋叔', 'A cover is not a wall. Things still get in. They just arrive politely.']],
    'UNDER-ROOF — mind your head. Mind everyone else\'s.',
    'Light comes through the roof for the first time in years, and the rune with it.'),

  'ㄈ': v('Basketmouth', '匚村', 'farm',
    'cane growers who weave open boxes, and insist they are not baskets',
    [['Fang the Elder', '方公', 'A box with a lid is a coffin. A box without one is an invitation.'],
     ['Reed', '葦姊', 'Feel the air move through it. That gap is the whole point of the shape.'],
     ['Split-Cane', '劈仔', 'Everything I make is missing a side. That is not a flaw, it is the design.']],
    'BASKETMOUTH — open on one side, always, on principle.',
    'The open box on the shrine turns out to have held a rune the entire time.'),

  // ---- alveolars: the knife, the upended child, thereupon, strength -------
  'ㄉ': v('Knifewater', '刀渡', 'harborTown',
    'fishermen who fillet on the dock before the boat is even tied',
    [['Dao', '刀嫂', 'One cut, from the gill to the tail. Two cuts means you were thinking.'],
     ['Netmender', '補網', 'The knife is for the fish. The needle is for everything after.'],
     ['The Ice Boy', '冰仔', 'Cold, then cut. Cut, then cold. Get it backwards and you will hear about it.']],
    'KNIFEWATER — gut on the boards, not in the boat.',
    'The blade on the shrine turns edge-up, and stops being a blade.'),

  'ㄊ': v('Topsyturn', '𠫓村', 'green',
    'a village that stores everything upside down, and can explain why',
    [['Tu the Younger', '倒弟', 'Rain cannot get into a pot that is already the wrong way up.'],
     ['Grandmother Flip', '翻婆', 'I hung the baby up by the ankles once. Best sleep she ever had.'],
     ['The Cellarman', '窖伯', 'Down here everything is the right way up. That is why nobody visits.']],
    'TOPSYTURN — please leave the village as you found it. Inverted.',
    'The shrine turns over, and what falls out of it is yours.'),

  'ㄋ': v('Thereupon', '乃村', 'farm',
    'a village where nobody states a fact without stating what followed',
    [['Nai', '乃姑', 'It rained. Thereupon the road went. Thereupon we built the other road.'],
     ['And-Then', '而後', 'You arrived. Thereupon I said this. You see how it works.'],
     ['The Chronicler', '記生', 'I only write the second half of sentences. The first halves take care of themselves.']],
    'THEREUPON — the notice board only carries consequences.',
    'You learn the rune. Thereupon the village goes back to its business.'),

  'ㄌ': v('Liftstone', '力村', 'ruinCamp',
    'stone-lifters among fallen walls, who care more for the lift than the stone',
    [['Li', '力嬸', 'The stone does not care. Lift it properly anyway.'],
     ['Bent Knees', '屈膝', 'Back straight. Always. My back is not straight, which is how I know.'],
     ['The Counter', '數叔', 'Nobody here can tell you what the stones are for. Ask again next year.']],
    'LIFTSTONE — lift with the legs. The village has opinions.',
    'You lift the last stone off the shrine, and it is lighter than it looked.'),

  // ---- velars: the ditch, the held breath, the cliff ----------------------
  'ㄍ': v('Twin Ditches', '巜圳', 'farm',
    'irrigators who dig everything in pairs, because one ditch is an accident',
    [['Gou', '溝伯', 'Two channels. If one silts up, the water has somewhere else to be.'],
     ['Sluice', '閘妹', 'Water is stupid and reliable. That is why I trust it over people.'],
     ['The Mudlark', '泥仔', 'Everything ends up in the ditch eventually. Mostly boots.']],
    'TWIN DITCHES — do not dam the second one. We are begging you.',
    'Water finds the second channel, and carries the rune down to your hand.'),

  'ㄎ': v('Kilnbreath', '丂窯', 'ruinCamp',
    'kiln-tenders who hold their breath while the fire turns, out of respect',
    [['Kao', '考公', 'A held breath is not an empty one. It is a full one, waiting.'],
     ['Ash', '灰姨', 'When it comes out you will hear it crack. Do not breathe until then.'],
     ['The Stoker', '添火', 'Eleven years of holding it in. The village is very good at waiting.']],
    'KILNBREATH — no talking within twenty paces of a firing.',
    'The kiln cracks open, everyone exhales at once, and the rune is in the ash.'),

  'ㄏ': v('Cliffshelter', '厂庇', 'highland',
    'a whole settlement living under one leaning cliff, which they call the Hand',
    [['Han', '厂婆', 'It has leaned like that for four hundred years. It will lean tomorrow too.'],
     ['Echo', '回生', 'Shout at the Hand. It shouts back. That is the only conversation left here.'],
     ['The Watcher', '望仔', 'I watch the overhang. Someone has to. It has never once fallen.']],
    'CLIFFSHELTER — do not shout near the loose face. We are asking nicely.',
    'You shout under the Hand, and this time something shouts back with a name.'),

  // ---- palatals: entwining, the small stream, the downstroke --------------
  'ㄐ': v('Vinewind', '丩藤', 'orchard',
    'rope-braiders who claim never to have cut a vine in their lives',
    [['Jiu', '丩姊', 'Two strands are a knot. Three are a rope. One is just a vine having a day.'],
     ['Twist', '扭叔', 'Braid against the way it wants to go. It will hold better and resent you less.'],
     ['The Untangler', '解婆', 'They pay me to undo what they were paid to do. Good village.']],
    'VINEWIND — take a vine, leave a vine.',
    'The braid on the shrine comes apart into three strands and one rune.'),

  'ㄑ': v('Thinbrook', '〈溪', 'waterside',
    'channel-diggers who make their streams as narrow as they can bear',
    [['Quan', '泉妹', 'Narrow water moves faster. Wide water just lies there being a lake.'],
     ['Pebble', '石仔', 'You can step over any brook in this village. That is the boast.'],
     ['The Measurer', '量公', 'A hand\'s width. If it is two, we have failed and must dig again.']],
    'THINBROOK — mind the channel. It is narrower than it looks.',
    'The thin water runs one last time, and leaves the rune in the streambed.'),

  'ㄒ': v('Underline', '丅村', 'temple',
    'scribes who write everything below the line, and nothing above it',
    [['Xia', '下先生', 'Above the line is for gods and landlords. We work underneath.'],
     ['Ruler', '尺姨', 'Draw the line first. Then you know where you are not allowed to go.'],
     ['The Footnote', '註仔', 'Everything important in this village happens at the bottom of the page.']],
    'UNDERLINE — nothing written above the rule. Nothing.',
    'The line on the shrine stays where it is. What was beneath it is yours.'),

  // ---- retroflex: the sprout, the step, the sleeper, the sun --------------
  'ㄓ': v('Sproutfield', '㞢田', 'farm',
    'seedling growers who talk about going somewhere and mean upward',
    [['Zhi', '之姑', 'It goes. That is all a sprout does, and it does it very hard.'],
     ['Green Thumb', '青指', 'Curl your tongue back like a shoot under a stone. Then push.'],
     ['The Transplanter', '移叔', 'Everything here started somewhere else. So did everyone.']],
    'SPROUTFIELD — do not walk on what is going up.',
    'A shoot comes up through the shrine floor with a rune folded inside it.'),

  'ㄔ': v('Stepway', '彳道', 'market',
    'couriers who count every pace and will tell you the number',
    [['Chi', '彳兄', 'Four thousand two hundred to the next village. I have never once been wrong.'],
     ['Left Foot', '左腳', 'A step is half a walk. Nobody remembers the other half.'],
     ['The Sandal-Maker', '鞋婆', 'They wear through on the left. Always the left. Ask them why. They cannot say.']],
    'STEPWAY — the road is measured. Do not add to it.',
    'You take one more step than you meant to, and the shrine counts it.'),

  'ㄕ': v('Longrest', '尸寮', 'waterside',
    'a village of professional sleepers, whose work is taken very seriously',
    [['Shi', '尸姨', 'Lie down properly or do not lie down. Half-resting helps nobody.'],
     ['Pillow', '枕仔', 'Tongue back, jaw loose, shoulders down. That is the posture. And the sound.'],
     ['The Night Watch', '守夜', 'Somebody has to stay up so the rest can do it properly.']],
    'LONGREST — quiet before noon. Quiet after noon.',
    'The sleeper on the shrine turns over once and hands you something.'),

  'ㄖ': v('Sunmark', '日村', 'highland',
    'sun-dryers on a high terrace, who argue endlessly about the angle',
    [['Ri', '日伯', 'Four hours on this side. Four on the other. Anything else is showing off.'],
     ['Shade', '蔭妹', 'I sell the only shade in the village. Business is unfortunately excellent.'],
     ['The Sundial', '晷公', 'The mark moves. Everything here is named after the mark moving.']],
    'SUNMARK — nothing dries in the shade. Nothing.',
    'The shadow crosses the mark, and the shrine burns a rune into the boards.'),

  // ---- sibilants: the tally, the seven, the private thing -----------------
  'ㄗ': v('Tallyhouse', '卩署', 'market',
    'clerks with tally sticks, who have counted everything at least twice',
    [['Zi', '節姑', 'Split the stick. You keep half, I keep half. Now neither of us can lie.'],
     ['Notch', '刻仔', 'One notch a bushel. My arm is a very boring autobiography.'],
     ['The Auditor', '查婆', 'Somebody counted this before you. Somebody will count it after.']],
    'TALLYHOUSE — bring your half of the stick.',
    'The two halves of the tally meet, and the count comes out as a rune.'),

  'ㄘ': v('Sevenstones', '𠀁石', 'ruinCamp',
    'a camp built inside a ring of seven standing stones, six of which remain',
    [['Ci', '七叔', 'Seven. There have always been seven. Do not count them.'],
     ['The Sixth', '第六', 'I am named after the one that fell. It is not a cheerful name.'],
     ['Hiss', '嘶婆', 'Put your tongue flat and let it out hard. That is what the stones do in wind.']],
    'SEVENSTONES — do not count the stones. It upsets people.',
    'The seventh stone is not there, and the rune is exactly where it stood.'),

  'ㄙ': v('Quietfold', '厶隱', 'green',
    'keepers of small private things, none of which they will discuss',
    [['Si', '私姨', 'Everyone here holds one thing back. It is the only rule and it works.'],
     ['The Closed Loop', '圈仔', 'A secret is just a circle you did not finish telling.'],
     ['Whisper', '低生', 'S is the sound of a thing not being said. You can hear it from here.']],
    'QUIETFOLD — ask once. Do not ask twice.',
    'Somebody finally says the quiet thing out loud, and it is a rune.'),

  // ---- medials: one, five, the vessel ------------------------------------
  'ㄧ': v('Oneline', '一村', 'farm',
    'ploughmen who cut one furrow, straight across, and call it a day',
    [['Yi', '一先生', 'One line. The first thing any child writes, and the last thing they master.'],
     ['The Brush', '筆姑', 'It goes across, not down. Down is a different village entirely.'],
     ['Straight', '直仔', 'Everything in this village is one of something. It gets lonely.']],
    'ONELINE — one stroke. One.',
    'The single line on the shrine turns sideways, and stands up as a rune.'),

  'ㄨ': v('Crosshand', '㐅村', 'market',
    'five trades on one street, and a superstition about crossed fingers',
    [['Wu', '五嬸', 'Five. Cross the fingers of one hand and you have written it.'],
     ['The Fifth', '第五', 'Four shops agree on the price. I am the reason there is an argument.'],
     ['Crossroads', '交叔', 'Two lines meeting is not a mistake. It is the whole character.']],
    'CROSSHAND — five stalls, five prices, one street.',
    'The crossed sticks on the shrine come apart and one of them is a rune.'),

  'ㄩ': v('Cupwell', '凵井', 'waterside',
    'well-keepers who insist the vessel matters more than the water',
    [['Yu', '凵婆', 'Round your lips like the mouth of the well. Now say "ee" without moving your tongue.'],
     ['The Bucket', '桶仔', 'Open at the top. Everything worth having is open at the top.'],
     ['Rope', '繩公', 'Down empty, up full. Forty years. I have no other stories.']],
    'CUPWELL — the well is open. Please do not fall in it.',
    'The bucket comes up, and there is a rune sitting in the bottom of it.'),

  // ---- simple finals ------------------------------------------------------
  'ㄚ': v('Forkbranch', '丫村', 'orchard',
    'branch-cutters who only ever cut where a branch splits in two',
    [['Ya', '丫姊', 'Cut at the fork. Anywhere else and the tree holds it against you.'],
     ['Wide Open', '開仔', 'Drop your jaw like the fork of a branch. That is the sound. That is all of it.'],
     ['The Pruner', '剪婆', 'Two ways to go and you take neither. That is what a fork is for.']],
    'FORKBRANCH — cut at the split, never between.',
    'The forked branch on the shrine opens wider than it should, and gives.'),

  'ㄛ': v('Breathhollow', '𠀀谷', 'highland',
    'glassblowers who work in a valley shaped like an open mouth',
    [['He', '呵伯', 'Round the lips. Push out slow. The glass knows if you rushed.'],
     ['Bubble', '泡妹', 'Everything here is mostly breath. Including the people.'],
     ['The Cooling Rack', '冷架', 'Out it comes, warm and round. Just like the sound.']],
    'BREATHHOLLOW — breathe out. Everything here is breathed out.',
    'The last bubble rises out of the shrine and does not burst.'),

  'ㄜ': v('Second Breath', '二息', 'highland',
    'the sister village to Breathhollow, which stopped rounding its lips',
    [['E', '額姑', 'Same breath as over the hill. We just stopped making a shape of it.'],
     ['Flatlip', '平唇', 'Say their sound. Now unpurse. That is us. We are the unbothered version.'],
     ['The Deserter', '離仔', 'I moved here from Breathhollow. It was too much effort being round.']],
    'SECOND BREATH — same air, less ceremony.',
    'The shrine breathes out without shaping it, and the rune drops flat into your palm.'),

  'ㄝ': v('Alsotown', '也村', 'green',
    'a village that has never once been the main point of anything',
    [['Ye', '也婆', 'We are always the second half. "And also." That is the whole address.'],
     ['附', '附仔', 'Nobody comes here on purpose. They come here as well as somewhere.'],
     ['The Afterthought', '後想', 'I stand alone about twice a year. The rest of the time I am attached.']],
    'ALSOTOWN — and also, this village.',
    'For once the village is the main clause, and the shrine notices.'),

  // ---- diphthongs ---------------------------------------------------------
  'ㄞ': v('Yearsend', '亥村', 'green',
    'keepers of the last month, who take the end of things professionally',
    [['Hai', '亥公', 'Twelfth branch. After me there is nothing, and then there is everything again.'],
     ['The Last Lamp', '末燈', 'Somebody has to put it out. It might as well be somebody cheerful.'],
     ['Sweeper', '掃姨', 'Start wide, finish narrow. That is the sound and that is the year.']],
    'YEARSEND — nothing after this. Come back in spring.',
    'The last lamp goes out, and the rune is what is left glowing.'),

  'ㄟ': v('Driftford', '乁渡', 'harborTown',
    'ferrymen who never row, on the grounds that the water is already going',
    [['Yi of the Ford', '移伯', 'Push off. Sit down. It takes longer and costs less.'],
     ['The Pole', '篙仔', 'I touch the bottom twice a crossing. That is not rowing, that is advice.'],
     ['Slack Water', '平潮', 'It rises, then it settles. Say it the same way and you have the sound.']],
    'DRIFTFORD — no rowing on the ford. It is considered rude.',
    'The raft comes back on its own, and there is a rune sitting on the boards.'),

  'ㄠ': v('Silkcoil', '幺絲', 'orchard',
    'mulberry growers and silk-winders, who measure a year in coils',
    [['Yao', '幺妹', 'Tiny. That is what the character means. Everything starts tiny and gets long.'],
     ['The Reel', '軸叔', 'Wind it down and out. Down and out. That is the mouth shape too.'],
     ['Loose Thread', '散線', 'One coil came undone in my grandmother\'s time. We still talk about it.']],
    'SILKCOIL — wind tight. Unwind slowly.',
    'The coil on the shrine unwinds all the way, and a rune is at the center.'),

  'ㄡ': v('Righthand', '又村', 'green',
    'a village of helpers, who consider being asked twice a compliment',
    [['You', '又姨', 'Again. That is what the character means. Ask me again, I do not mind.'],
     ['The Open Palm', '掌仔', 'A right hand, reaching. Round your lips at the end of it.'],
     ['Twice', '再生', 'Everything worth doing here has been done at least twice.']],
    'RIGHTHAND — ask again. We prefer it.',
    'A hand comes out of the shrine, and puts a rune in yours.'),

  // ---- nasals -------------------------------------------------------------
  'ㄢ': v('Blossomgate', '𢎘門', 'orchard',
    'flower growers who close every gate at dusk and open it at first light',
    [['An', '安婆', 'It opens. Then it shuts, at the tip of the tongue. Feel where it stops.'],
     ['Petal', '瓣仔', 'Wide first. Closed after. That is a blossom and that is the sound.'],
     ['The Gatekeeper', '守門', 'Nothing here stays open. That is not sadness, it is horticulture.']],
    'BLOSSOMGATE — the gate closes at dusk. So does the sound.',
    'The last blossom on the shrine closes over a rune and hands it to you.'),

  'ㄣ': v('Hidewell', '𠃉村', 'waterside',
    'well-diggers who hide things extremely well, including, once, the village',
    [['En', '隱叔', 'Smaller than the gate village. Smaller mouth, smaller sound, smaller everything.'],
     ['The Cache', '藏妹', 'It is here. I am standing on it. You will not find it.'],
     ['Nobody', '無名', 'We were hidden for eleven years. Nobody came looking. That stung a little.']],
    'HIDEWELL — there is nothing here. Move along.',
    'Something that was hidden stops being hidden, and it is a rune.'),

  'ㄤ': v('Crookback', '尢村', 'highland',
    'carriers bent under loads, who have made a virtue of the shape',
    [['Ang', '尢公', 'Bent, not broken. The sound goes all the way to the back and stays there.'],
     ['The Yoke', '軛姨', 'Straight backs fall over. Ask anyone here. We are all still standing.'],
     ['Long Haul', '遠擔', 'It rings on for a while after you stop. Both the load and the word.']],
    'CROOKBACK — bend. It is easier and it lasts longer.',
    'The last load comes off a bent back, and underneath it is a rune.'),

  'ㄥ': v('Armhold', '𠃋村', 'farm',
    'wrestlers who compete only in how long they can hold a bent arm still',
    [['Eng', '肱伯', 'Bend it. Hum. Feel it in the chest, not the teeth.'],
     ['The Elbow', '肘仔', 'Everything in this village is a joint. Nothing here is straight.'],
     ['Steady', '穩婆', 'Three days once. My cousin held it three days. He is insufferable.']],
    'ARMHOLD — no straightening. That is the entire sport.',
    'An arm unbends for the first time in years, and drops a rune.'),

  'ㄦ': v('Twolegs', '儿村', 'green',
    'a village run entirely by children, since everyone else keeps leaving',
    [['Er', '兒姊', 'Two legs, going. That is the whole character. Nothing on top.'],
     ['The Runner', '跑仔', 'I am the only word in the language that gets to be a word by itself.'],
     ['Small Two', '小二', 'Curl your tongue and say "are". You are already doing it. Congratulations.']],
    'TWOLEGS — mind the children. All of them.',
    'The children stop running long enough to hand you a rune, then go again.'),

  // ---- tone bells ---------------------------------------------------------
  tone1: v('The Level Bell', '平鐘', 'temple',
    'a bell that has been rung flat and high for four hundred years',
    [['The Flat Ringer', '平僧', 'No mark at all. The space bar commits it. That is the joke of the first tone.'],
     ['Even', '均姑', 'Hold it. Do not let it fall. Do not let it rise. Hold it.'],
     ['The Tuner', '調公', '媽. Mother. Flat and high and nothing happening to it.']],
    'THE LEVEL BELL — one note. Held.',
    'The bell holds its note, and does not stop, and the tone is yours.'),

  tone2: v('The Rising Bell', '揚鐘', 'temple',
    'a bell rung from underneath, so the note climbs out of it',
    [['The Rising Ringer', '揚僧', 'Up. Like asking "huh?" and meaning it.'],
     ['Question', '問妹', '麻. Hemp. Same mouth as mother, going somewhere else entirely.'],
     ['The Climber', '登仔', 'The key is 6. It is above the letters, because a roof goes on top.']],
    'THE RISING BELL — struck from below.',
    'The note climbs out of the bell and keeps climbing, and leaves a mark behind.'),

  tone3: v('The Dipping Bell', '上鐘', 'temple',
    'a bell that sinks before it sounds, which takes some getting used to',
    [['The Dipping Ringer', '上僧', 'Down to the floor of your voice, then back up. Take your time.'],
     ['The Valley', '谷姨', '馬. A horse. Nothing like a mother, and one mark apart.'],
     ['Patience', '忍公', 'Everyone rushes the third tone. Everyone. Including you, just now.']],
    'THE DIPPING BELL — allow it to fall first.',
    'The note goes all the way down, comes back, and brings a mark with it.'),

  tone4: v('The Falling Bell', '去鐘', 'temple',
    'a bell struck downward, once, in a manner nobody has ever called gentle',
    [['The Falling Ringer', '去僧', 'Down. Sharp. Like shutting a door on a conversation.'],
     ['The Order', '令仔', '罵. To scold. You will not mistake it for mother twice.'],
     ['Short Rope', '短繩', 'It is over before you have decided how you feel about it.']],
    'THE FALLING BELL — one strike. Downward. Do not linger.',
    'The bell drops its note like a shutter, and the mark falls out with it.'),

  tone5: v('The Light Bell', '輕鐘', 'temple',
    'a bell so light that half the village argues it has never actually rung',
    [['The Light Ringer', '輕僧', 'Barely there. Short. Unstressed. And it changes the whole word.'],
     ['Maybe', '或妹', '嗎. It turns a statement into a question and takes almost no effort.'],
     ['The Doubter', '疑叔', 'The key is 7. The mark is a dot. Some people write it first. Let them.']],
    'THE LIGHT BELL — you may not hear it. It rang.',
    'You are not certain the bell rang at all, and yet here is the mark.'),
};

// --- derived -------------------------------------------------------------

/**
 * The three villagers' full dialog: authored flavor first, then the teaching
 * line, generated from zhuyin.js so it can never be wrong.
 *
 * Villager 1 gives the sound, villager 2 gives the key, villager 3 gives the
 * origin. Every village follows that order, so a player learns where to go for
 * what within about two villages.
 */
export function villagerLines(runeId, index) {
  const village = VILLAGES[runeId];
  const rune = runeById(runeId);
  if (!village || !rune) return [];
  const [, , flavor] = village.npcs[index];
  const isTone = !rune.glyph;
  const glyph = isTone ? (rune.display || 'ˉ') : rune.glyph;

  switch (index) {
    case 0: {
      const example = exampleWordFor(runeId);
      const sound = isTone
        ? `Tone ${rune.number}: ${rune.hint}`
        : `${glyph} says "${rune.standalone || rune.pinyin}" — ${rune.sound}`;
      return [flavor, sound, example ? `As in ${example.hanzi} (${example.pinyin}), ${example.gloss}.` : null]
        .filter(Boolean);
    }
    case 1: {
      const key = isTone ? rune.keyLabel : keyName(rune.key);
      return [flavor, `${glyph} lives on the ${key} key. That never changes, on any keyboard.`];
    }
    default: {
      const origin = isTone
        ? `The mark is ${glyph}. ${rune.example} is what it does to a word.`
        : `${glyph} comes from ${rune.origin.char} (${rune.origin.reading}), ${rune.origin.meaning}.`;
      return [flavor, origin, isTone ? null : rune.mnemonic].filter(Boolean);
    }
  }
}

/** The line the shrine speaks when it gives up its rune, plus the call unlocked. */
export function trophyLines(runeId) {
  const village = VILLAGES[runeId];
  const rune = runeById(runeId);
  const special = SPECIALS[runeId];
  if (!village || !rune) return [];
  const glyph = rune.glyph || rune.display || 'ˉ';
  return [
    village.trophy,
    `${glyph} is yours.`,
    special ? `RUNE CALL UNLOCKED — ${special.name} (${special.hanzi}). ${special.blurb}` : null,
  ].filter(Boolean);
}

function keyName(key) {
  if (key === ' ') return 'Space';
  if (key === '-') return 'minus';
  if (key === ';') return 'semicolon';
  if (key === ',') return 'comma';
  if (key === '.') return 'period';
  if (key === '/') return 'slash';
  return key.toUpperCase();
}

export const VILLAGE_IDS = Object.keys(VILLAGES);
