/**
 * Browser smoke test.
 *
 * Boots the real game in headless Chromium, plays it with synthetic key
 * presses, and fails on any console error or unhandled rejection. This is the
 * only test that exercises rendering, input and the DOM screens; the
 * node --test suites cover the pure logic.
 *
 * Playwright is a dev-only dependency and is NOT installed in this repo -- it
 * is resolved from PLAYWRIGHT_PATH, or from a sibling project that has it.
 * Run with:  node tests/browser.smoke.mjs
 */

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT || 8123);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

function serve() {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      let path = decodeURIComponent(url.pathname);
      if (path === '/') path = '/index.html';
      const file = join(ROOT, normalize(path).replace(/^(\.\.[/\\])+/, ''));
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  return new Promise((resolve) => server.listen(PORT, () => resolve(server)));
}

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const candidates = [
    process.env.PLAYWRIGHT_PATH,
    'playwright',
    '/home/eo/site-fundivers/node_modules/playwright',
  ].filter(Boolean);
  for (const c of candidates) {
    try { return require(c); } catch { /* try the next one */ }
  }
  throw new Error(
    'Playwright not found. Install it (npm i -D playwright) or set PLAYWRIGHT_PATH.');
}

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? '  ok ' : '  FAIL'} ${name}${detail ? ` -- ${detail}` : ''}`);
}

/**
 * Press Space until no dialog is left, then keep watching briefly in case a
 * cutscene is still on its way in. Written as a state loop rather than a fixed
 * number of presses so it survives changes to pacing, typewriter speed or the
 * zone transition card.
 */
async function clearDialogs(page, budgetMs = 20000) {
  const deadline = Date.now() + budgetMs;
  let quietFor = 0;
  while (Date.now() < deadline) {
    if (await page.locator('.dialog').count()) {
      await page.keyboard.press('Space');
      await page.waitForTimeout(90);
      quietFor = 0;
      continue;
    }
    // A zone card means a cutscene is probably still on its way in; wait it out
    // rather than declaring the screen quiet.
    if (await page.locator('.zone-card').count()) {
      await page.waitForTimeout(150);
      quietFor = 0;
      continue;
    }
    await page.waitForTimeout(150);
    quietFor += 150;
    if (quietFor >= 900) return true;
  }
  return false;
}

/** Press Escape until every modal is gone. Escape only ever closes the top one. */
async function closeModals(page) {
  for (let i = 0; i < 8; i++) {
    const open = await page.locator('.panel, .drill, .puzzle, .rune-card, .dialog').count();
    if (!open) return true;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
  }
  return false;
}

/** Open the pause menu from a clean state and wait for it. */
async function openPause(page) {
  await closeModals(page);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.panel');
}

/** Walk one step in `dir`, which is enough to bump whatever is there. */
async function bump(page, dir) {
  const arrow = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[dir];
  await page.keyboard.down(arrow);
  await page.waitForTimeout(220);
  await page.keyboard.up(arrow);
  await page.waitForTimeout(250);
}

/**
 * Answer the active challenge correctly, over and over, until `selector`
 * disappears. Returns true if it did.
 *
 * A victory banner counts as done even though the node lingers for a moment
 * afterwards -- otherwise a slow teardown reads as a fight that was never won.
 */
async function answerUntilGone(page, key, selector, maxAnswers) {
  const deadline = Date.now() + maxAnswers * 1200;
  for (let i = 0; i < maxAnswers && Date.now() < deadline; i++) {
    if (!(await page.locator(selector).count())) return true;
    if (await page.locator('.battle-result.is-win').count()) return true;
    const solution = await page.evaluate(() => window.BPMF.solution());
    if (!solution) { await page.waitForTimeout(400); continue; }

    if (solution.input === 'letters') {
      for (const ch of solution.letters) {
        await page.keyboard.press(ch);
        await page.waitForTimeout(60);
      }
      await page.keyboard.press('Enter');
    } else {
      if (!solution.keys.length) { await page.waitForTimeout(400); continue; }
      for (const k of solution.keys) {
        await page.keyboard.press(k === ' ' ? 'Space' : k);
        await page.waitForTimeout(70);
      }
    }
    await page.waitForTimeout(450);
  }
  return !(await page.locator(selector).count())
    || (await page.locator('.battle-result.is-win').count()) > 0;
}

const run = async () => {
  const server = await serve();
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  // Fail fast: a missing selector is a bug, not something to wait 30s for.
  page.setDefaultTimeout(Number(process.env.SMOKE_TIMEOUT || 8000));

  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

  const key = async (k, times = 1, delay = 60) => {
    for (let i = 0; i < times; i++) { await page.keyboard.press(k); await page.waitForTimeout(delay); }
  };

  try {
    await page.goto(`http://localhost:${PORT}/?debug=1`, { waitUntil: 'networkidle' });

    check('title screen renders', await page.locator('.title-logo').isVisible());
    check('title menu has entries', (await page.locator('.title-item').count()) >= 5);
    check('title scene canvas is painted', await page.evaluate(() => {
      const c = document.getElementById('title-canvas');
      return c.width > 0 && c.getContext('2d').getImageData(4, 4, 1, 1).data[3] === 255;
    }));

    // --- reference chart, straight from the title screen ---
    await page.getByRole('button', { name: /Rune Chart/i }).first().click();
    await page.waitForSelector('.chart-table');
    const chartRows = await page.locator('.chart-table tbody tr').count();
    check('chart lists all 42 runes', chartRows === 42, `${chartRows} rows`);
    const kbdKeys = await page.locator('.panel .kbd-key').count();
    check('chart shows the full keyboard', kbdKeys === 42, `${kbdKeys} keys`);
    await key('Escape');

    // --- start the campaign ---
    await page.getByRole('button', { name: /^Begin|New game/i }).first().click();
    await page.waitForSelector('.dialog.is-cutscene');
    check('intro cutscene opens', true);
    // Step through the intro, the zone card and the zone-1 opener.
    check('cutscenes can be read through', await clearDialogs(page));

    check('game screen is up', await page.locator('#game-screen').isVisible());
    check('stage canvas has been drawn', await page.evaluate(() => {
      const c = document.getElementById('stage');
      const d = c.getContext('2d').getImageData(10, 10, 1, 1).data;
      return d[3] === 255 && (d[0] + d[1] + d[2]) > 0;
    }));
    check('HUD shows hearts', (await page.locator('#hud-hearts .heart').count()) === 5);
    check('HUD names the zone', /Bo Harbor/.test(await page.locator('#hud-zone').textContent()));

    // --- walking changes the world ---
    const before = await page.evaluate(() => document.getElementById('stage').toDataURL().length);
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(900);
    await page.keyboard.up('ArrowRight');
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => document.getElementById('stage').toDataURL().length);
    check('the world responds to walking', before !== after);

    // --- a village: learn a rune from the people who keep it ---
    const gate = await page.evaluate(() => window.BPMF.walkTo('village'));
    check('the region has village gates', !!gate);
    await bump(page, gate.dir);
    await clearDialogs(page);
    await page.waitForTimeout(400);
    const villageName = await page.locator('#hud-zone').textContent();
    check('bumping a gate enters the village', !/Bo Harbor/.test(villageName), villageName.trim());
    const villagers = await page.evaluate(() =>
      window.BPMF.entities().filter((e) => e.kind === 'npc').length);
    check('the village has three neighbours', villagers === 3, `${villagers}`);

    // Every villager teaches one thing: the sound, the key, the origin.
    let spoken = 0;
    for (let i = 0; i < 3; i++) {
      const npc = await page.evaluate((n) => {
        const list = window.BPMF.world().map.entities.filter((e) => e.kind === 'npc' && !e.removed);
        const target = list[n];
        if (!target) return null;
        return window.BPMF.walkTo('npc') && { x: target.x, y: target.y };
      }, i);
      if (!npc) break;
      const spot = await page.evaluate(({ x, y }) => {
        const w = window.BPMF.world();
        for (const [dx, dy, dir] of [[0, -1, 'down'], [0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left']]) {
          const nx = x + dx; const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w.map.width || ny >= w.map.height) continue;
          if (['#', 'T', '~', '^', '%', 'o'].includes(w.map.terrain[ny][nx])) continue;
          window.BPMF.teleport(nx, ny);
          w.player.dir = dir;
          return dir;
        }
        return null;
      }, npc);
      if (!spot) break;
      await bump(page, spot);
      if (await page.locator('.dialog').count()) { spoken += 1; await clearDialogs(page); }
    }
    check('villagers can be talked to', spoken >= 1, `${spoken} spoken to`);

    // --- the trophy shrine ---
    const shrine = await page.evaluate(() => window.BPMF.walkTo('shrine'));
    check('the village has a trophy shrine', !!shrine);
    await bump(page, shrine.dir);
    await page.waitForSelector('.puzzle.is-trial', { timeout: 5000 });
    check('the shrine sets a trial', true);
    check('the trial shows the rune it guards',
      (await page.locator('.trial-glyph').textContent()).trim().length > 0);
    const passed = await answerUntilGone(page, key, '.puzzle', 30);
    check('the trial can be passed', passed);
    await clearDialogs(page);
    await page.waitForTimeout(400);
    const learned = await page.evaluate(() =>
      Object.keys(window.BPMF.state().progress.runes).length);
    check('passing the trial recovers the rune', learned >= 1, `${learned} known`);

    // --- back out to the region ---
    const out = await page.evaluate(() => window.BPMF.walkTo('exit'));
    check('the village has a road out', !!out);
    await bump(page, out.dir);
    await clearDialogs(page);
    await page.waitForTimeout(500);
    check('the road out returns you to the region',
      /Bo Harbor/.test(await page.locator('#hud-zone').textContent()));
    const titles = await page.evaluate(() => window.BPMF.state().progress.achievements);
    check('recovering a rune earns a title', titles.includes('firstRune'), titles.join(', '));

    // --- a full battle, answered correctly ---
    // --- a full battle, answered correctly ---
    const foeSpot = await page.evaluate(() => window.BPMF.walkTo('foe'));
    check('debug API can find a foe', !!foeSpot);
    const xpBefore = await page.evaluate(() => window.BPMF.state().player.xp);
    await bump(page, foeSpot.dir);
    await page.waitForSelector('.battle', { timeout: 4000 });
    check('bumping a foe starts a battle', true);
    await page.waitForTimeout(1300);
    check('battle shows a prompt', (await page.locator('.battle .prompt-glyph').textContent()).trim().length > 0);
    check('battle shows the keyboard', (await page.locator('.battle .kbd-key').count()) === 42);
    check('battle shows an HP bar', await page.locator('.bar-enemy').isVisible());

    const won = await answerUntilGone(page, key, '.battle', 40);
    check('the battle can be won by answering correctly', won, won ? '' : 'battle never ended');
    await page.waitForTimeout(1800);
    const xpAfter = await page.evaluate(() => window.BPMF.state().player.xp);
    check('winning a battle grants XP', xpAfter > xpBefore, `${xpBefore} -> ${xpAfter}`);
    const foesLeft = await page.evaluate(() => window.BPMF.entities().filter((e) => e.kind === 'foe').length);
    check('the defeated foe is gone from the map', foesLeft < 2, `${foesLeft} left`);

    // --- a gate puzzle ---
    await page.evaluate(() => window.BPMF.learnAll());
    const gateSpot = await page.evaluate(() => window.BPMF.walkTo('gate'));
    check('debug API can find the gate', !!gateSpot);
    await bump(page, gateSpot.dir);
    await page.waitForSelector('.puzzle', { timeout: 4000 });
    check('the gate opens a puzzle', true);
    check('the gate shows progress pips', (await page.locator('.pip').count()) >= 3);
    const solved = await answerUntilGone(page, key, '.puzzle', 40);
    check('the gate can be solved', solved);
    await page.waitForTimeout(400);
    const gateOpen = await page.evaluate(() => window.BPMF.state().progress.zones['1'].gateOpen);
    check('the open gate is recorded in the save', gateOpen === true);

    // --- the boss, and the zone beyond it ---
    const bossSpot = await page.evaluate(() => window.BPMF.walkTo('boss'));
    check('debug API can find the boss', !!bossSpot);
    await bump(page, bossSpot.dir);
    await page.waitForTimeout(600);
    await clearDialogs(page);
    await page.waitForSelector('.battle.is-boss', { timeout: 5000 });
    check('the boss fight starts', true);
    await page.waitForTimeout(2000);
    const bossHp = await page.locator('.bar-text').first().textContent();
    check('the boss has more HP than a foe', Number(bossHp.split('/')[1]) >= 6, bossHp);
    // --- Rune Call ---
    const filled = await page.evaluate(() => window.BPMF.fillVoice());
    check('the Voice meter can fill', filled);
    await page.waitForTimeout(300);
    check('a full meter offers a Rune Call',
      (await page.locator('.battle .bar-voice.is-ready').count()) === 1);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(300);
    check('Tab opens the Rune Call', (await page.locator('.battle.is-calling').count()) === 1);
    const callKey = await page.evaluate(() => {
      const known = Object.keys(window.BPMF.state().progress.runes);
      const map = { tone1: ' ', tone2: '6', tone3: '3', tone4: '4', tone5: '7' };
      for (const id of known) {
        if (map[id]) return map[id];
        const el = document.querySelector(`.battle .kbd-key[data-key]`);
        if (el) {
          const found = [...document.querySelectorAll('.battle .kbd-key')]
            .find((k) => k.getAttribute('aria-label')?.includes(id));
          if (found) return found.dataset.key;
        }
      }
      return null;
    });
    check('a recovered rune can be called', !!callKey, callKey || 'none found');
    if (callKey) {
      await page.keyboard.press(callKey === ' ' ? 'Space' : callKey);
      await page.waitForTimeout(500);
      const after = await page.evaluate(() => window.BPMF.battle()?.voice ?? -1);
      check('calling a rune spends the meter', after === 0, `voice ${after}`);
      check('the call is announced',
        /[A-Z]/.test(await page.locator('.battle .battle-feedback').first().textContent()));
    }

    const bossWon = await answerUntilGone(page, key, '.battle', 90);
    check('the boss can be beaten', bossWon);
    await page.waitForTimeout(2200);
    await clearDialogs(page);
    await page.waitForTimeout(600);
    const cleared = await page.evaluate(() => window.BPMF.state().progress.clearedZones);
    check('beating the boss clears the zone', cleared.includes(1), JSON.stringify(cleared));

    // --- travelling to another zone ---
    await page.evaluate(() => window.BPMF.zone(9));
    await page.waitForTimeout(900);
    await clearDialogs(page);
    await page.waitForTimeout(500);
    check('another zone loads', /Tone Temple/.test(await page.locator('#hud-zone').textContent()));

    // --- the ending ---
    const cardSeen = await (async () => {
      const jump = page.evaluate(() => window.BPMF.zone(10));
      for (let i = 0; i < 30; i++) {
        if (await page.locator('.zone-card').count()) return true;
        await page.waitForTimeout(50);
      }
      await jump;
      return false;
    })();
    check('travelling plays a zone card', cardSeen);
    await page.waitForTimeout(900);
    await clearDialogs(page);
    await page.waitForTimeout(400);
    check('the final zone loads', /Great Lexicon/.test(await page.locator('#hud-zone').textContent()));
    await page.evaluate(() => window.BPMF.clearZone());
    const portal = await page.evaluate(() => window.BPMF.walkTo('portal'));
    check('debug API can find the portal', !!portal);
    await bump(page, portal.dir);
    await page.waitForTimeout(900);
    await page.waitForSelector('.dialog', { timeout: 6000 });
    check('stepping through the last portal starts the ending', true);
    await clearDialogs(page);
    await page.waitForTimeout(700);
    check('the ending returns you to the title screen',
      await page.locator('#title-screen').isVisible() && !(await page.locator('.dialog').count()));

    // --- compose drill: typing a whole word ---
    await page.getByRole('button', { name: /Continue/i }).first().click();
    await page.waitForTimeout(900);
    await clearDialogs(page);
    await page.evaluate(() => window.BPMF.zone(1));
    await page.waitForTimeout(700);
    await clearDialogs(page);
    await openPause(page);
    await page.getByRole('button', { name: /The Dojo/i }).first().click();
    await page.waitForSelector('.dojo-menu');
    check('dojo lists its drills', (await page.locator('.dojo-menu .menu-item').count()) === 4);
    await page.getByRole('button', { name: /Word Forge/i }).first().click();
    await page.waitForSelector('.drill', { timeout: 4000 });
    check('the compose drill starts', await page.locator('.drill-score').isVisible());
    // expected() hands back one key at a time, so keep pressing until the word
    // is finished rather than guessing how many keys it needs.
    let composed = 0;
    for (let word = 0; word < 3; word += 1) {
      let pressed = 0;
      for (let i = 0; i < 24; i++) {
        const keys = await page.evaluate(() => window.BPMF.expected());
        if (!keys.length) break;
        await page.keyboard.press(keys[0] === ' ' ? 'Space' : keys[0]);
        pressed += 1;
        await page.waitForTimeout(70);
      }
      if (pressed) composed += 1;
      await page.waitForTimeout(600);
    }
    const drillScore = Number((await page.locator('.drill-score').textContent()).trim());
    check('whole words can be typed rune by rune', composed >= 1 && drillScore >= 1,
      `typed ${composed} words, score ${drillScore}`);
    await closeModals(page);

    // --- Escape closes exactly one modal at a time ---
    await openPause(page);
    check('pause menu opens', (await page.locator('.menu-item').count()) >= 6);
    await page.getByRole('button', { name: /Spellbook/i }).first().click();
    await page.waitForSelector('.spellbook');
    check('spellbook lists every rune', (await page.locator('.rune-cell').count()) === 42);
    await page.locator('.rune-cell.is-known').first().click();
    await page.waitForSelector('.rune-detail');
    check('a rune opens its detail card', true);
    await key('Escape');
    await page.waitForTimeout(300);
    check('Escape closes only the top modal',
      (await page.locator('.rune-detail').count()) === 0 && (await page.locator('.spellbook').count()) === 1);
    await closeModals(page);

    await openPause(page);
    await page.getByRole('button', { name: /Records/i }).first().click();
    await page.waitForSelector('.stats');
    check('records show a keyboard heat map', await page.locator('.kbd.is-heat').isVisible());
    check('records list the titles', (await page.locator('.title-item-row').count()) >= 15);
    check('at least one title is earned', (await page.locator('.title-item-row.is-earned').count()) >= 1);
    check('records count answers', /[1-9]/.test(await page.locator('.stat-value').nth(2).textContent()));
    await closeModals(page);

    await openPause(page);
    await page.getByRole('button', { name: /World Map/i }).first().click();
    await page.waitForSelector('.worldmap');
    check('world map lists ten zones', (await page.locator('.worldmap-zone').count()) === 10);
    check('cleared zones are marked', (await page.locator('.worldmap-zone.is-cleared').count()) >= 1);
    await closeModals(page);

    await openPause(page);
    await page.getByRole('button', { name: /Settings/i }).first().click();
    await page.waitForSelector('.settings');
    check('settings expose the hint modes', (await page.locator('#set-hints option').count()) === 3);
    await page.selectOption('#set-hints', 'never');
    await page.waitForTimeout(200);
    const hintPref = await page.evaluate(() => window.BPMF.state().settings.hints);
    check('changing a setting is saved', hintPref === 'never', hintPref);
    await page.selectOption('#set-hints', 'auto');
    await closeModals(page);

    // --- persistence ---
    const saved = await page.evaluate(() => localStorage.getItem('bpmf-adventure/save/v1'));
    check('progress is written to localStorage', !!saved && JSON.parse(saved).version === 1);
    const runeCount = saved ? Object.keys(JSON.parse(saved).progress.runes).length : 0;
    check('learned runes were saved', runeCount > 0, `${runeCount} runes`);

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    check('a saved game offers Continue',
      await page.getByRole('button', { name: /Continue/i }).first().isVisible());

    await page.screenshot({ path: 'tests/screenshot-title.png' });

    check('no console errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  } catch (err) {
    check('smoke run completed', false, err.message);
    try { await page.screenshot({ path: 'tests/screenshot-failure.png' }); } catch { /* ignore */ }
  } finally {
    await browser.close();
    server.close();
  }

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} browser checks passed`);
  if (failed.length) {
    console.log('failed:', failed.map((f) => f.name).join(', '));
    process.exitCode = 1;
  }
};

run();
