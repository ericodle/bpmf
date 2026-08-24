import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Import every module and make sure it loads.
 *
 * This is cheap insurance against a missing export or a typo in an import
 * path -- the class of mistake that only shows up when a player opens the
 * page. `main.js` is excluded because it boots the game on import and needs a
 * DOM; the browser smoke test covers it.
 */
const ROOT = new URL('../src/', import.meta.url).pathname;
const SKIP = new Set(['main.js']);

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(path));
    else if (entry.name.endsWith('.js')) out.push(path);
  }
  return out;
}

const files = (await walk(ROOT)).filter((f) => !SKIP.has(relative(ROOT, f)));

test('there are modules to check', () => {
  assert.ok(files.length >= 18, `only found ${files.length}`);
});

for (const file of files) {
  const name = relative(ROOT, file);
  test(`${name} loads and exports something`, async () => {
    const mod = await import(pathToFileURL(file).href);
    assert.ok(Object.keys(mod).length > 0, `${name} exports nothing`);
  });
}
