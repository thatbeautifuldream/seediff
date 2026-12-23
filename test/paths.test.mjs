import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../dist/index.js', import.meta.url));

test('path selection in generated diff pages', (t) => {
  const tmp = mkdtempSync(join(tmpdir(), 'seediff-test-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true }));
  const repo = join(tmp, 'repo');
  const src = join(repo, 'src');
  mkdirSync(src, { recursive: true });
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' });
  const write = (file, text) => writeFileSync(join(repo, file), text + '\n');
  const run = (cwd, ...args) => execFileSync(process.execPath, [cli, '--no-open', ...args], {
    cwd, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, TMPDIR: tmp, TMP: tmp, TEMP: tmp },
  }).trim();
  function page(cwd, ...args) {
    const html = readFileSync(run(cwd, ...args), 'utf8');
    return JSON.parse(html.match(/window\.__DIFF__ = (.*);<\/script>/)[1]);
  }

  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.com');
  git('config', 'commit.gpgsign', 'false');
  for (const file of ['src/a.ts', 'other', 'gone', 'main', 'same']) write(file, 'initial');
  git('add', '.');
  git('commit', '-qm', 'base');
  git('switch', '-qc', 'feature');
  write('other', 'unrelated');
  git('commit', '-qam', 'unrelated commit');
  write('src/a.ts', 'committed');
  git('commit', '-qam', 'selected commit');
  write('src/a.ts', 'staged');
  write('other', 'unrelated staged');
  git('add', '.');
  const index = git('write-tree');
  write('src/a.ts', 'working');
  write('src/new file.ts', 'new file');
  write('main', 'ambiguous');
  write('-flag', 'dash');
  rmSync(join(repo, 'gone'));

  const one = page(repo, 'src/a.ts');
  assert.deepEqual(one.files, { 'src/a.ts': ['initial\n', 'working\n'] });
  assert.deepEqual(one.commits.map(c => c[1]), ['Uncommitted changes', 'selected commit']);
  assert.doesNotMatch(JSON.stringify(one), /unrelated|new file\.ts/);
  assert.match(page(repo, 'main', '--', 'src/', 'gone').patch, /deleted file mode/);
  assert.match(page(repo, 'src/').patch, /new file\.ts/);
  assert.match(page(repo, '--', 'main').patch, /ambiguous/);
  assert.match(page(repo, 'main').patch, /unrelated/);
  assert.match(page(repo, '--', '-flag').patch, /\+dash/);
  assert.equal(run(repo, 'same'), 'seediff: no changes');
  assert.equal(run(repo, '--local', 'missing'), 'seediff: no changes');
  assert.match(page(src, '--local', 'new file.ts').patch, /b\/src\/new file.ts/);
  assert.match(page(src, '--local', '../gone').patch, /deleted file mode/);
  assert.deepEqual(page(src, '--staged', '*.ts').files, { 'src/a.ts': ['committed\n', 'staged\n'] });
  assert.deepEqual(page(src, '--local', 'a.ts').files, { 'src/a.ts': ['committed\n', 'working\n'] });
  assert.match(page(repo).patch, /unrelated/);
  write('src/a.ts', 'follow up');
  const next = page(repo, 'src/a.ts');
  assert.deepEqual(next.since.files, { 'src/a.ts': ['working\n', 'follow up\n'] });
  assert.doesNotMatch(next.since.patch, /unrelated/);
  assert.equal(git('write-tree'), index);
  write('other', 'outside selection');
  git('add', 'other');
  assert.equal(page(repo, 'src/a.ts').since.patch, next.since.patch);
  assert.throws(() => run(repo, '--local', '../outside'), /seediff: fatal: .*outside/);
});
