import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
// A fixed path, because the viewer keys saved notes and Viewed state by it.
const tmp = path.join(os.tmpdir(), 'seediff-demo');
const repo = path.join(tmp, 'repo');
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: repo, encoding: 'utf8', env: { ...process.env, TMPDIR: tmp } }).trim();

fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(repo, { recursive: true });
run('git', 'clone', '--quiet', 'https://github.com/thatbeautifuldream/seediff', '.');

// Two runs, so the page has a Since last run view.
let out;
for (const rev of ['eecb297', 'v0.0.6']) {
  run('git', 'checkout', '--quiet', '-B', 'feat/since-last-run', rev);
  out = run(process.execPath, at('dist/index.js'), '--no-open', 'v0.0.5');
}

const html = fs.readFileSync(out, 'utf8');
if (!html.includes('"since":{')) throw new Error('The demo has no Since last run view');
const head = `<title>Live demo · seediff</title>
    <meta name="description" content="A real seediff page, made from a change to seediff itself." />
    <link rel="icon" type="image/png" sizes="64x64" href="favicon.png" />
    <link rel="icon" type="image/svg+xml" sizes="any" href="favicon.svg" />`;
if (!html.includes('<title>seediff</title>')) throw new Error('No title to replace in the generated page');
fs.writeFileSync(at('website/public/demo.html'), html.replace('<title>seediff</title>', head));
console.log(`website/public/demo.html: ${(html.length / 1e6).toFixed(1)} MB`);
