/**
 * Menus: pause, spellbook, reference chart, stats, settings, world map.
 *
 * All of them are the same thing -- a modal panel over whatever is running --
 * so they share `openPanel`. Escape closes; the game underneath keeps its
 * state and simply stops receiving input while a panel is up.
 */

import { el, registerModal } from './dom.js';
import { bus } from '../core/events.js';
import { getState, update, resetSave, exportSave, importSave } from '../core/store.js';
import { setMode, getMode } from '../engine/input.js';
import { sfx, speak, refreshMusic, setVolume, hasSpeech } from '../core/audio.js';
import { SYMBOLS, TONES, runeById } from '../data/zhuyin.js';
import { createKeyboardView } from './keyboardView.js';
import { strengthOf, isMastered } from '../core/srs.js';
import { ZONES, zoneRuneIds } from '../data/worlds.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { SPECIALS, EFFECTS, describeCall } from '../data/specials.js';
import { CHARACTERS } from '../data/story.js';

/**
 * Generic modal. Resolves with whatever `close(value)` is called with.
 *
 * `body` and `actions` may be functions taking `close`, so a menu can dismiss
 * its own panel without hunting for it in the DOM (which breaks the moment two
 * panels are open at once).
 */
export function openPanel(host, { title, subtitle, body, actions = [], wide = false, onClose = null }) {
  return new Promise((resolve) => {
    const previousMode = getMode();
    setMode('locked');
    const root = el('div', { class: 'panel-backdrop' });
    const content = typeof body === 'function' ? body((v) => close(v)) : body;
    const footer = (typeof actions === 'function' ? actions((v) => close(v)) : actions) || [];
    const panel = el('div', {
      class: `panel ${wide ? 'is-wide' : ''}`,
      role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1',
    },
      el('header', { class: 'panel-head' },
        el('h2', {}, title),
        subtitle ? el('p', {}, subtitle) : null,
        el('button', { class: 'panel-close', type: 'button', 'aria-label': 'Close', onclick: () => close(null) }, '✕'),
      ),
      el('div', { class: 'panel-body' }, content),
      footer.length ? el('footer', { class: 'panel-foot' }, ...footer) : null,
    );
    root.append(panel);
    host.append(root);
    root.addEventListener('click', (e) => { if (e.target === root) close(null); });

    const release = registerModal(() => { sfx('back'); close(null); }, () => close(null));

    function close(value) {
      release();
      root.remove();
      setMode(previousMode === 'locked' ? 'overworld' : previousMode);
      onClose?.();
      resolve(value);
    }
    panel.close = close;
    // Move focus into the panel so Tab cycles its controls, not the page behind it.
    (panel.querySelector('.panel-body button, .panel-body input, .panel-body select') || panel).focus();
  });
}

// --- pause ----------------------------------------------------------------

export function openPauseMenu(host, { onAction }) {
  const items = [
    ['resume', 'Resume', 'Back to the world'],
    ['spellbook', 'Spellbook', 'Every rune you have learned'],
    ['chart', 'Rune Chart', 'All 37, with keys and origins'],
    ['dojo', 'The Dojo', 'Practice without dying'],
    ['map', 'World Map', 'Where you have been'],
    ['stats', 'Records', 'Accuracy, speed, weak keys'],
    ['settings', 'Settings', 'Sound, hints, timers'],
    ['controls', 'Controls', 'Every key the game listens to'],
    ['title', 'Save & Quit', 'Progress is already saved'],
  ];
  return openPanel(host, {
    title: 'Paused',
    body: (close) => el('div', { class: 'menu-list' },
      ...items.map(([id, label, hint]) => el('button', {
        class: 'menu-item', type: 'button',
        onclick: () => { sfx('select'); close(id); onAction(id); },
      }, el('span', { class: 'menu-item-label' }, label), el('span', { class: 'menu-item-hint' }, hint)))),
  });
}

// --- spellbook ------------------------------------------------------------

export function openSpellbook(host) {
  const state = getState();
  const known = state.progress.runes;
  const body = el('div', { class: 'spellbook' });

  const groups = [
    ['Initials', SYMBOLS.filter((s) => s.cls === 'initial')],
    ['Medials', SYMBOLS.filter((s) => s.cls === 'medial')],
    ['Finals', SYMBOLS.filter((s) => s.cls === 'final')],
  ];

  for (const [label, list] of groups) {
    const grid = el('div', { class: 'rune-grid' });
    for (const s of list) {
      const rec = known[s.glyph];
      const strength = strengthOf(rec);
      const cell = el('button', {
        class: `rune-cell ${rec ? 'is-known' : 'is-unknown'} ${isMastered(rec) ? 'is-mastered' : ''}`,
        type: 'button',
        style: { '--strength': strength.toFixed(2) },
        onclick: () => { if (rec) speak(s.glyph); sfx('cursor'); showRuneDetail(host, s); },
      },
        el('span', { class: 'rune-cell-glyph' }, rec ? s.glyph : '?'),
        el('span', { class: 'rune-cell-key' }, rec ? keyLabel(s.key) : ''),
        el('span', { class: 'rune-cell-bar', style: { width: `${strength * 100}%` } }),
      );
      grid.append(cell);
    }
    body.append(el('h3', {}, label), grid);
  }

  const toneGrid = el('div', { class: 'rune-grid' });
  for (const t of TONES) {
    const id = `tone${t.number}`;
    const rec = known[id];
    toneGrid.append(el('button', {
      class: `rune-cell ${rec ? 'is-known' : 'is-unknown'}`,
      type: 'button',
      style: { '--strength': strengthOf(rec).toFixed(2) },
      onclick: () => { sfx('cursor'); showRuneDetail(host, t); },
    },
      el('span', { class: 'rune-cell-glyph' }, rec ? (t.display || 'ˉ') : '?'),
      el('span', { class: 'rune-cell-key' }, rec ? t.keyLabel : ''),
      el('span', { class: 'rune-cell-bar', style: { width: `${strengthOf(rec) * 100}%` } }),
    ));
  }
  body.append(el('h3', {}, 'Tones'), toneGrid);

  const total = SYMBOLS.length + TONES.length;
  const have = Object.keys(known).length;
  return openPanel(host, {
    title: 'Spellbook',
    subtitle: `${have} of ${total} runes recovered`,
    body, wide: true,
  });
}

function showRuneDetail(host, rune) {
  const isTone = !rune.glyph;
  const rec = getState().progress.runes[isTone ? `tone${rune.number}` : rune.glyph];
  const body = el('div', { class: 'rune-detail' },
    el('div', { class: 'rune-detail-glyph' }, isTone ? (rune.display || 'ˉ') : rune.glyph),
    el('dl', {},
      el('dt', {}, 'Sound'), el('dd', {}, isTone ? `tone ${rune.number} -- ${rune.name}` : `${rune.standalone || rune.pinyin}  /${rune.ipa}/`),
      el('dt', {}, 'Key'), el('dd', {}, isTone ? rune.keyLabel : keyLabel(rune.key)),
      isTone ? null : el('dt', {}, 'Origin'),
      isTone ? null : el('dd', {}, `${rune.origin.char} (${rune.origin.reading}) -- ${rune.origin.meaning}`),
      el('dt', {}, isTone ? 'Shape' : 'Mnemonic'), el('dd', {}, isTone ? rune.hint : rune.mnemonic),
      el('dt', {}, 'Practice'),
      el('dd', {}, rec && rec.seen
        ? `${rec.correct}/${rec.seen} correct  ·  box ${rec.box}/5  ·  ${rec.avgMs ? `${(rec.avgMs / 1000).toFixed(1)}s avg` : '-'}`
        : 'Not practiced yet'),
    ),
    callCard(isTone ? `tone${rune.number}` : rune.glyph, !!rec),
  );
  return openPanel(host, { title: isTone ? `Tone ${rune.number}` : rune.glyph, body });
}

/**
 * The Rune Call panel.
 *
 * Shown greyed out until the rune is recovered, because half the point of a
 * village is wanting the thing it keeps.
 */
function callCard(runeId, known) {
  const special = SPECIALS[runeId];
  if (!special) return null;
  const state = getState();
  const effect = EFFECTS[special.effect];
  return el('div', { class: `call-card ${known ? '' : 'is-locked'}` },
    el('span', { class: 'call-hanzi', style: { color: effect.color } }, known ? special.hanzi : '？'),
    el('div', { class: 'call-body' },
      el('strong', {}, known ? `${special.name} — Rune Call` : 'Rune Call — locked'),
      el('p', {}, known ? special.blurb : 'Recover this rune to learn what it does.'),
      known ? el('p', { class: 'call-effect', style: { color: effect.color } },
        describeCall(runeId, strengthOf(state.progress.runes[runeId]), state.player.atk)) : null,
    ),
  );
}

// --- reference chart ------------------------------------------------------

export function openChart(host) {
  const body = el('div', { class: 'chart' });
  const kb = createKeyboardView({ onKey: (k) => {
    const rune = SYMBOLS.find((s) => s.key === k);
    if (rune) { speak(rune.glyph); showRuneDetail(host, rune); }
  } });
  kb.setHints('always');
  body.append(
    el('p', { class: 'chart-lead' },
      'This is a real Taiwanese keyboard. Every rune below sits on exactly one key, '
      + 'and the columns are the lesson: ㄅㄆㄇㄈ run straight down 1-Q-A-Z.'),
    kb.root,
  );

  const table = el('table', { class: 'chart-table' },
    el('thead', {}, el('tr', {},
      el('th', {}, 'Rune'), el('th', {}, 'Sound'), el('th', {}, 'Key'),
      el('th', {}, 'Class'), el('th', {}, 'From'), el('th', {}, 'Notes'))),
  );
  const tbody = el('tbody', {});
  for (const s of SYMBOLS) {
    tbody.append(el('tr', {},
      el('td', { class: 'chart-glyph' }, s.glyph),
      el('td', {}, `${s.standalone || s.pinyin}  /${s.ipa}/`),
      el('td', { class: 'chart-key' }, keyLabel(s.key)),
      el('td', {}, s.cls),
      el('td', {}, `${s.origin.char} ${s.origin.reading}`),
      el('td', {}, s.sound),
    ));
  }
  for (const t of TONES) {
    tbody.append(el('tr', { class: 'chart-tone' },
      el('td', { class: 'chart-glyph' }, t.display || 'ˉ'),
      el('td', {}, `tone ${t.number} -- ${t.name}`),
      el('td', { class: 'chart-key' }, t.keyLabel),
      el('td', {}, 'tone'),
      el('td', {}, t.contour || '-'),
      el('td', {}, `${t.hint}  ${t.example}`),
    ));
  }
  table.append(tbody);
  body.append(table);

  return openPanel(host, {
    title: 'Rune Chart',
    subtitle: '37 symbols, 5 tones, one keyboard',
    body, wide: true,
    onClose: () => kb.destroy(),
  });
}

// --- stats ----------------------------------------------------------------

export function openStats(host) {
  const state = getState();
  const { stats, player, progress } = state;
  const accuracy = stats.answers ? Math.round((stats.correct / stats.answers) * 100) : 0;

  const kb = createKeyboardView({ onKey: () => {} });
  kb.setHints('always');
  kb.showHeat(progress.runes);

  const runeIds = [...SYMBOLS.map((s) => s.glyph), ...TONES.map((t) => `tone${t.number}`)];
  const weakest = runeIds
    .filter((id) => progress.runes[id]?.seen)
    .sort((a, b) => strengthOf(progress.runes[a]) - strengthOf(progress.runes[b]))
    .slice(0, 8);

  const body = el('div', { class: 'stats' },
    el('div', { class: 'stat-grid' },
      stat('Scribe level', player.level),
      stat('Accuracy', `${accuracy}%`),
      stat('Answers', stats.answers),
      stat('Battles won', stats.battlesWon),
      stat('Best combo', `x${stats.bestCombo}`),
      stat('Fastest answer', stats.fastestMs ? `${(stats.fastestMs / 1000).toFixed(2)}s` : '-'),
      stat('Runes recovered', `${Object.keys(progress.runes).length}/42`),
      stat('Zones cleared', `${progress.clearedZones.length}/${ZONES.length}`),
      stat('Titles', `${(progress.achievements || []).length}/${ACHIEVEMENTS.length}`),
    ),
    el('h3', {}, 'Keyboard heat'),
    el('p', { class: 'muted' }, 'Brighter keys are the ones you answer fast and right. Dark keys need work.'),
    kb.root,
    el('h3', {}, 'Titles'),
    el('p', { class: 'muted' }, `${(progress.achievements || []).length} of ${ACHIEVEMENTS.length} earned.`),
    el('div', { class: 'title-list' }, ...ACHIEVEMENTS.map((a) => {
      const got = (progress.achievements || []).includes(a.id);
      return el('div', { class: `title-item-row ${got ? 'is-earned' : ''}` },
        el('span', { class: 'title-hanzi' }, got ? a.hanzi : '？'),
        el('span', { class: 'title-name' }, got ? a.name : '???'),
        el('span', { class: 'title-blurb' }, a.blurb));
    })),
    el('h3', {}, 'Weakest runes'),
    weakest.length
      ? el('div', { class: 'weak-list' }, ...weakest.map((id) => {
        const rune = runeById(id);
        const rec = progress.runes[id];
        return el('div', { class: 'weak-item' },
          el('span', { class: 'weak-glyph' }, rune.glyph || rune.display || 'ˉ'),
          el('span', {}, `${Math.round(strengthOf(rec) * 100)}%`),
          el('span', { class: 'muted' }, `${rec.correct}/${rec.seen}`),
        );
      }))
      : el('p', { class: 'muted' }, 'Nothing practiced yet.'),
  );

  return openPanel(host, {
    title: 'Records', body, wide: true,
    onClose: () => kb.destroy(),
  });
}

function stat(label, value) {
  return el('div', { class: 'stat' },
    el('span', { class: 'stat-value' }, String(value)),
    el('span', { class: 'stat-label' }, label));
}

// --- settings -------------------------------------------------------------

export function openSettings(host) {
  const s = getState().settings;
  const body = el('div', { class: 'settings' });

  const rows = [
    toggle('music', 'Music', s.music, (v) => { s.music = v; refreshMusic(); }),
    toggle('sfx', 'Sound effects', s.sfx, (v) => { s.sfx = v; }),
    slider('volume', 'Volume', s.volume, (v) => { s.volume = v; setVolume(v); }),
    toggle('speech', 'Spoken Mandarin', s.speech, (v) => { s.speech = v; }),
    slider('speechRate', 'Speech speed', s.speechRate, (v) => { s.speechRate = v; }, 0.5, 1.3),
    choice('hints', 'Keyboard hints', s.hints, [
      ['auto', 'Only when you are stuck'],
      ['always', 'Label every key (easier)'],
      ['never', 'Never label a key (hardest)'],
    ], (v) => { s.hints = v; bus.emit('settings:hints', v); }),
    toggle('timers', 'Battle timers', s.timers, (v) => { s.timers = v; }),
    toggle('showRomanization', 'Show pinyin in prompts', s.showRomanization, (v) => { s.showRomanization = v; }),
    toggle('reducedMotion', 'Reduced motion', s.reducedMotion, (v) => { s.reducedMotion = v; }),
  ];
  rows.forEach((r) => body.append(r));

  body.append(el('p', { class: 'muted setting-note' },
    'A labelled keyboard answers every "press the key" drill for you, so the '
    + 'default only labels the key when the game decides you need help. '
    + 'On a touch screen you may want "Label every key".'));

  if (!hasSpeech()) {
    body.append(el('p', { class: 'warn' },
      'No Mandarin voice is installed in this browser, so "Hear it" will stay silent. '
      + 'Chrome and Edge ship one; Firefox uses the system voices.'));
  }

  body.append(el('h3', {}, 'Save data'));
  const io = el('div', { class: 'settings-io' },
    el('button', { class: 'btn', type: 'button', onclick: () => downloadSave() }, 'Export save'),
    el('button', { class: 'btn', type: 'button', onclick: () => uploadSave(host) }, 'Import save'),
    el('button', { class: 'btn btn-danger', type: 'button', onclick: () => confirmReset(host) }, 'Erase everything'),
  );
  body.append(io);

  return openPanel(host, {
    title: 'Settings', body,
    onClose: () => update(() => {}),
  });
}

function toggle(id, label, value, onChange) {
  const input = el('input', {
    type: 'checkbox', id: `set-${id}`, checked: value,
    onchange: (e) => { onChange(e.target.checked); update(() => {}); sfx('cursor'); },
  });
  return el('label', { class: 'setting-row', for: `set-${id}` }, input, el('span', {}, label));
}

function slider(id, label, value, onChange, min = 0, max = 1) {
  const out = el('span', { class: 'setting-value' }, value.toFixed(2));
  const input = el('input', {
    type: 'range', id: `set-${id}`, min, max, step: 0.05, value,
    oninput: (e) => { const v = Number(e.target.value); out.textContent = v.toFixed(2); onChange(v); update(() => {}); },
  });
  return el('label', { class: 'setting-row', for: `set-${id}` }, el('span', {}, label), input, out);
}

function choice(id, label, value, options, onChange) {
  const select = el('select', {
    id: `set-${id}`,
    onchange: (e) => { onChange(e.target.value); update(() => {}); sfx('cursor'); },
  }, ...options.map(([v, l]) => el('option', { value: v, selected: v === value }, l)));
  return el('label', { class: 'setting-row', for: `set-${id}` }, el('span', {}, label), select);
}

function downloadSave() {
  const blob = new Blob([exportSave()], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: 'bpmf-adventure-save.json' });
  document.body.append(a);
  a.click();
  a.remove();
}

function uploadSave(host) {
  const input = el('input', { type: 'file', accept: 'application/json' });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    const ok = importSave(await file.text());
    await openPanel(host, {
      title: ok ? 'Save loaded' : 'That file did not work',
      body: el('p', {}, ok ? 'Reloading...' : 'It was not a save from this game.'),
    });
    if (ok) location.reload();
  });
  input.click();
}

async function confirmReset(host) {
  const confirmed = await openPanel(host, {
    title: 'Erase everything?',
    body: el('p', {}, 'This erases every rune, every zone and every record. There is no undo.'),
    actions: (close) => [
      el('button', { class: 'btn btn-danger', type: 'button', onclick: () => close(true) }, 'Erase'),
      el('button', { class: 'btn', type: 'button', onclick: () => close(false) }, 'Keep my save'),
    ],
  });
  if (confirmed) { resetSave(); location.reload(); }
}

// --- world map ------------------------------------------------------------

export function openWorldMap(host, { onTravel } = {}) {
  const state = getState();
  return openPanel(host, { title: 'World Map', wide: true, body: (close) => buildWorldMap(state, close, onTravel) });
}

function buildWorldMap(state, close, onTravel) {
  const body = el('div', { class: 'worldmap' });
  body.append(el('p', { class: 'muted' },
    'Each island is a column of the keyboard -- the keys under every zone are the '
    + 'ones it teaches. Cleared islands stay open; go back any time to farm a rune '
    + 'you keep fumbling.'));

  const grid = el('div', { class: 'worldmap-grid' });
  for (const z of ZONES) {
    const cleared = state.progress.clearedZones.includes(z.id);
    const reachable = z.id <= state.progress.furthestZone;
    const runes = zoneRuneIds(z);
    const known = runes.filter((r) => state.progress.runes[r]).length;
    grid.append(el('button', {
      class: `worldmap-zone ${cleared ? 'is-cleared' : ''} ${reachable ? '' : 'is-locked'}`,
      type: 'button',
      disabled: !reachable,
      onclick: () => {
        if (!reachable) return;
        sfx('select');
        close(z.id);
        onTravel?.(z.id);
      },
    },
      el('span', { class: 'worldmap-id' }, String(z.id).padStart(2, '0')),
      el('span', { class: 'worldmap-hanzi' }, z.hanzi),
      el('span', { class: 'worldmap-name' }, z.name),
      keyStrip(z, reachable),
      el('span', { class: 'worldmap-progress' },
        reachable ? (runes.length ? `${known}/${runes.length} runes` : 'mastery trial') : 'locked'),
    ));
  }
  body.append(grid);
  return body;
}

/**
 * The keys a zone teaches, drawn as little keycaps.
 *
 * This is the whole pitch of the curriculum in one widget: zone 1 is the
 * column 1-Q-A-Z, zone 2 is 2-W-S-X, and so on. Seeing them stacked is what
 * makes the keyboard stop looking arbitrary.
 */
function keyStrip(zone, revealed) {
  const runes = zoneRuneIds(zone);
  if (!runes.length) {
    return el('span', { class: 'worldmap-teaches' }, zone.drills ? 'all five tones' : 'everything');
  }
  return el('span', { class: 'worldmap-keys' }, ...runes.map((id) => {
    const rune = runeById(id);
    const key = rune.key === ' ' ? '␣' : (rune.key || '').toUpperCase();
    const glyph = rune.glyph || rune.display || 'ˉ';
    return el('span', { class: 'keycap' },
      el('span', { class: 'keycap-key' }, key),
      el('span', { class: 'keycap-glyph' }, revealed ? glyph : '?'));
  }));
}

// --- controls -------------------------------------------------------------

const CONTROLS = [
  ['Arrows / WASD', 'Walk. Walk into something to talk to it, open it, or fight it.'],
  ['Space / Enter', 'Talk and advance dialog. While typing, Space is tone 1.'],
  ['Esc', 'Pause. In a menu, close it. In a fight, nothing -- you are committed.'],
  ['Tab', 'Spend a drop of ink for a hint during a fight or a gate.'],
  ['Backspace', 'Undo the last rune you typed.'],
  ['M', 'World map -- travel back to any zone you have reached.'],
  ['I', 'Spellbook -- every rune, with how well you know it.'],
  ['H', 'Where do I go next?'],
  ['6 3 4 7', 'The tone keys: rising, dipping, falling, neutral.'],
  ['Space (typing)', 'Tone 1. It has no mark, so the space bar commits it.'],
];

export function openControls(host) {
  const body = el('div', { class: 'controls' },
    el('p', { class: 'muted' },
      'The game reads your keyboard by position, not by character, so it works '
      + 'the same on QWERTY, Dvorak, Colemak or AZERTY hardware.'),
    el('dl', { class: 'controls-list' },
      ...CONTROLS.flatMap(([k, what]) => [el('dt', {}, el('kbd', {}, k)), el('dd', {}, what)])),
    el('p', { class: 'muted' },
      'On a touch screen: the d-pad walks, and every rune key on the on-screen '
      + 'keyboard can be tapped.'),
  );
  return openPanel(host, { title: 'Controls', body });
}

// --- credits --------------------------------------------------------------

export function openCredits(host) {
  const body = el('div', { class: 'credits' },
    el('p', {}, 'A game about the thirty-seven shapes Taiwan uses to write sound.'),
    el('h3', {}, 'Cast'),
    ...Object.values(CHARACTERS).map((c) => el('p', {},
      el('strong', { style: { color: c.color } }, `${c.name} ${c.hanzi}`), ' -- ', c.blurb)),
    el('h3', {}, 'How it was made'),
    el('p', {}, 'No images, no audio files and no libraries. Every sprite is a grid of characters '
      + 'in src/engine/sprites.js, every sound is a WebAudio envelope, and the Mandarin comes from '
      + 'your own browser\'s speech engine.'),
    el('p', { class: 'muted' }, 'Zhuyin data, keyboard layout and vocabulary live in src/data/ -- '
      + 'they are meant to be read and corrected.'),
  );
  return openPanel(host, { title: 'Credits', body });
}

function keyLabel(key) {
  if (key === ' ') return 'Space';
  if (key === '-') return '−';
  return key.toUpperCase();
}
