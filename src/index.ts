#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { execFile, execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const here = path.dirname(fileURLToPath(import.meta.url));
const usage = `Usage: seediff [base] [options]

See your changes as a GitHub-style diff page before you push.

With no base, compares the working tree (untracked files included) to where
the branch was cut from origin/HEAD, origin/main, origin/master, main or master.

Options:
  --local        Only uncommitted changes (working tree vs HEAD)
  --staged       Only staged changes
  -w             Start with whitespace changes hidden
  --no-open      Write the page but don't open it
  -s, --serve    Also serve the page at http://localhost:4949 until Ctrl+C,
                 for browsers that can't open files, like on a remote machine
  -v, --version  Print the version
  -h, --help     Print this help`;

let parsed;
try {
  parsed = parseArgs({
    allowPositionals: true,
    options: {
      local: { type: 'boolean' },
      staged: { type: 'boolean' },
      w: { type: 'boolean', short: 'w' },
      'no-open': { type: 'boolean' },
      serve: { type: 'boolean', short: 's' },
      version: { type: 'boolean', short: 'v' },
      help: { type: 'boolean', short: 'h' },
    },
  });
} catch (e) {
  console.error(`seediff: ${(e as Error).message}\n\n${usage}`);
  process.exit(1);
}
const { values: args, positionals } = parsed;
if (args.help) {
  console.log(usage);
  process.exit(0);
}
if (args.version) {
  console.log(JSON.parse(fs.readFileSync(path.join(here, '../package.json'), 'utf8')).version);
  process.exit(0);
}

const git = (...a: string[]) =>
  execFileSync('git', ['-c', 'core.quotePath=off', ...a], { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] });
const tryGit = (...a: string[]) => {
  try {
    return git(...a).trim();
  } catch {
    return '';
  }
};
const diff = (...a: string[]) => git('diff', '--no-color', '--no-ext-diff', '-M', '--src-prefix=a/', '--dst-prefix=b/', ...a);

if (tryGit('rev-parse', '--is-inside-work-tree') !== 'true') {
  console.error('seediff: not inside a git repository');
  process.exit(1);
}
const root = git('rev-parse', '--show-toplevel').trim();
process.chdir(root);

// ponytail: untracked files over 1 MB show as binary; raise the cap if people diff large text files.
function untracked() {
  return tryGit('ls-files', '--others', '--exclude-standard', '-z')
    .split('\0')
    .filter(Boolean)
    .map((f) => {
      const stat = fs.lstatSync(f, { throwIfNoEntry: false });
      if (!stat || stat.isDirectory()) return '';
      const link = stat.isSymbolicLink();
      const head = `diff --git a/${f} b/${f}\nnew file mode ${link ? '120000' : stat.mode & 0o111 ? '100755' : '100644'}\n`;
      const buf = link ? Buffer.from(fs.readlinkSync(f)) : stat.size > 1 << 20 ? null : fs.readFileSync(f);
      if (!buf || buf.subarray(0, 8000).includes(0)) return `${head}Binary files /dev/null and b/${f} differ\n`;
      if (!buf.length) return head;
      const text = buf.toString('utf8');
      const lines = text.split('\n');
      const eol = lines.at(-1) === '';
      if (eol) lines.pop();
      return `${head}--- /dev/null\n+++ b/${f}\n@@ -0,0 +1${lines.length === 1 ? '' : `,${lines.length}`} @@\n+${lines.join('\n+')}\n${eol ? '' : '\\ No newline at end of file\n'}`;
    })
    .join('');
}

// ponytail: files over 1 MB can't expand context; raise the cap if people need it.
function contents(oldRev: string, index: boolean, newRev?: string) {
  const files: Record<string, [string, string]> = {};
  const read = (f: () => string) => {
    try {
      const text = f();
      return text.length > 1 << 20 || text.includes('\0') ? undefined : text;
    } catch {}
  };
  const out = git('diff', '--name-status', '-z', '-M', ...(index ? ['--cached'] : []), oldRev, ...(newRev ? [newRev] : [])).split('\0');
  for (let i = 0; i < out.length - 1; ) {
    const status = out[i++];
    const from = out[i++];
    const to = status.startsWith('R') ? out[i++] : from;
    if (!/^[MR]/.test(status) || status === 'R100') continue;
    const old = read(() => git('show', `${oldRev}:${from}`));
    const now = read(() => (newRev ? git('show', `${newRev}:${to}`) : index ? git('show', `:${to}`) : fs.readFileSync(to, 'utf8')));
    if (old !== undefined && now !== undefined) files[to] = [old, now];
  }
  return files;
}

const branch = tryGit('branch', '--show-current') || tryGit('rev-parse', '--short', 'HEAD');
let patch: string;
let patchW: string;
let title: string;
let detail: string;
let files: Record<string, [string, string]>;
let commits: string[][] = [];
if (args.staged) {
  patch = diff('--cached');
  patchW = diff('-w', '--cached');
  files = contents('HEAD', true);
  title = 'Staged changes';
  detail = `on ${branch}`;
} else if (args.local) {
  const extra = untracked();
  patch = diff('HEAD') + extra;
  patchW = diff('-w', 'HEAD') + extra;
  files = contents('HEAD', false);
  title = 'Uncommitted changes';
  detail = `on ${branch}`;
} else {
  const base = positionals[0] ?? ['origin/HEAD', 'origin/main', 'origin/master', 'main', 'master'].find((r) => tryGit('rev-parse', '--verify', '--quiet', r));
  const mergeBase = base && tryGit('merge-base', base, 'HEAD');
  if (!mergeBase) {
    console.error(`seediff: couldn't find a base branch${base ? ` for ${base}` : ''}. Pass one, like \`seediff main\`.`);
    process.exit(1);
  }
  const extra = untracked();
  patch = diff(mergeBase) + extra;
  patchW = diff('-w', mergeBase) + extra;
  files = contents(mergeBase, false);
  commits = tryGit('log', '--format=%h%x00%s%x00%an%x00%ar', `${mergeBase}..HEAD`)
    .split('\n')
    .filter(Boolean)
    .map((l) => l.split('\0'));
  if (tryGit('status', '--porcelain')) commits.unshift(['', 'Uncommitted changes', '', '']);
  title = branch;
  detail = `compared to ${base!.replace(/^origin\/HEAD$/, tryGit('rev-parse', '--abbrev-ref', 'origin/HEAD') || base)} at ${mergeBase.slice(0, 7)}`;
}

if (!patch.trim()) {
  console.log('seediff: no changes');
  process.exit(0);
}

// ponytail: snapshots are unreferenced git trees, so `git gc` can prune them after about two weeks; the since view then disappears until the next two runs.
function snapshot() {
  if (args.staged) return tryGit('write-tree');
  const index = path.join(os.tmpdir(), `seediff-index-${process.pid}`);
  try {
    fs.copyFileSync(git('rev-parse', '--git-path', 'index').trim(), index);
  } catch {}
  try {
    const env = { ...process.env, GIT_INDEX_FILE: index };
    execFileSync('git', ['add', '-A'], { env, stdio: 'ignore' });
    return execFileSync('git', ['write-tree'], { env, encoding: 'utf8' }).trim();
  } catch {
    return '';
  } finally {
    fs.rmSync(index, { force: true });
  }
}

let since: { patch: string; patchW: string | null; files: Record<string, [string, string]>; time: number } | null = null;
const tree = snapshot();
if (tree) {
  const runsFile = path.resolve(git('rev-parse', '--git-path', 'seediff-runs.json').trim());
  let runs: Record<string, { current: [string, number]; previous?: [string, number] }> = {};
  try {
    runs = JSON.parse(fs.readFileSync(runsFile, 'utf8'));
  } catch {}
  const key = `${branch}${args.staged ? ' --staged' : ''}`;
  const last = runs[key];
  if (last?.current[0] !== tree) runs[key] = { current: [tree, Date.now()], previous: last?.current };
  fs.writeFileSync(runsFile, JSON.stringify(runs));
  const previous = runs[key].previous;
  if (previous && tryGit('cat-file', '-t', previous[0]) === 'tree') {
    const p = diff(previous[0], tree);
    const pW = diff('-w', previous[0], tree);
    if (p.trim()) since = { patch: p, patchW: pW === p ? null : pW, files: contents(previous[0], false, tree), time: previous[1] };
  }
}

const html = fs
  .readFileSync(path.join(here, 'template.html'), 'utf8')
  .replace('/*__CSS__*/', () =>
    fs
      .readFileSync(path.join(here, 'styles.css'), 'utf8')
      .replace(/url\(["']?fonts\/([^"')]+)["']?\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(here, 'fonts', f)).toString('base64')})`),
  )
  .replace('/*__VIEWER__*/', () => fs.readFileSync(path.join(here, 'viewer.js'), 'utf8').replace(/<\/script/gi, '<\\/script'))
  .replace('"__DATA__"', () => JSON.stringify({ patch, patchW: patchW === patch ? null : patchW, ws: !!args.w, files, commits, title, detail, repo: root, since }).replace(/</g, '\\u003c'));

const out = path.join(os.tmpdir(), 'seediff.html');
fs.writeFileSync(out, html);
const open = (target: string) => {
  if (!args['no-open']) execFile(process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open', [target]);
};
console.log(out);
if (args.serve) {
  const url = 'http://localhost:4949/';
  http
    .createServer((_, res) => {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end(fs.readFileSync(out));
    })
    .on('error', (e: NodeJS.ErrnoException) => {
      if (e.code !== 'EADDRINUSE') throw e;
      console.log(`${url} (already served by another seediff --serve)`);
      open(url);
    })
    .listen(4949, '127.0.0.1', () => {
      console.log(`${url} (Ctrl+C to stop)`);
      open(url);
    });
} else open(out);
