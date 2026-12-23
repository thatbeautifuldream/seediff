import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const cli = fileURLToPath(new URL('../dist/index.js', import.meta.url));

function generate(tmp) {
  const repo = join(tmp, 'repo');
  mkdirSync(repo);
  const git = (...args) => execFileSync('git', args, { cwd: repo });
  const write = (file, text) => writeFileSync(join(repo, file), text + '\n');
  const run = () => execFileSync(process.execPath, [cli, '--no-open', 'main'], {
    cwd: repo, encoding: 'utf8', env: { ...process.env, TMPDIR: tmp, TMP: tmp, TEMP: tmp },
  }).trim();
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.com');
  git('config', 'commit.gpgsign', 'false');
  write('a.ts', 'export const a = 1;');
  git('add', '.');
  git('commit', '-qm', 'base');
  git('switch', '-qc', 'feature/a-long-branch-name');
  write('a.ts', 'export const a = 2;');
  git('commit', '-qam', 'change a');
  run();
  write('b.ts', 'export const b = 1;');
  return pathToFileURL(run()).href;
}

// Pairs of header controls that overlap, and controls that are cut off or squeezed to nothing.
function headerProblems() {
  const controls = [...document.querySelectorAll('header :is(button, h1, p, #runs, #progress)')]
    .filter((el) => el.getClientRects().length)
    .map((el) => ({ name: el.id || el.title, box: el.getBoundingClientRect() }));
  return controls.flatMap(({ name, box: a }, i) => [
    ...(a.width < 16 ? [`${name} is squeezed`] : []),
    ...(a.left < 0 || a.right > innerWidth ? [`${name} is off screen`] : []),
    ...controls.slice(i + 1)
      .filter(({ box: b }) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)
      .map((other) => `${name} overlaps ${other.name}`),
  ]);
}

test('viewer in a browser', async (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'seediff-test-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const url = generate(tmp);
  const browser = await chromium.launch();
  t.after(() => browser.close());

  async function open(t, width, hash = '') {
    const phone = width < 640;
    const context = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: 'light', isMobile: phone, hasTouch: phone });
    t.after(() => context.close());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    t.after(() => assert.deepEqual(errors, []));
    await page.goto(url + hash);
    await page.getByText('export const').first().waitFor();
    return page;
  }

  for (const width of [320, 390, 640, 768, 1024, 1280]) {
    for (const hash of ['', '#since']) {
      await t.test(`header fits at ${width}px ${hash}`, async (t) => {
        const page = await open(t, width, hash);
        assert.equal(await page.locator('#runs [aria-current]').textContent(), hash ? 'Since last run' : 'All changes');
        assert.deepEqual(await page.evaluate(headerProblems), []);
        await page.evaluate(() => {
          const note = { side: 'additions', start: 1, lineNumber: 1, text: 'A note' };
          localStorage.setItem(`seediff:notes:${window.__DIFF__.repo}`, JSON.stringify({ 'a.ts': [note], 'b.ts': [note] }));
        });
        await page.reload();
        await page.locator('#copy-notes').waitFor();
        assert.deepEqual(await page.evaluate(headerProblems), []);
      });
    }
  }

  await t.test('viewed state and theme persist', async (t) => {
    const page = await open(t, 1280);
    await page.keyboard.press('v');
    await page.locator('#viewed-count', { hasText: '1/2' }).waitFor();
    await page.locator('#theme').click();
    await page.reload();
    await page.locator('#viewed-count', { hasText: '1/2' }).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), true);
  });
});
