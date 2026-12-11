#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const here = path.dirname(fileURLToPath(import.meta.url));
const usage = `Usage: seediff [options]

See your branch as a GitHub-style diff before you push. Coming soon.

Options:
  -v, --version  Print the version
  -h, --help     Print this help`;
let args;
try {
  args = parseArgs({
    options: {
      version: { type: 'boolean', short: 'v' },
      help: { type: 'boolean', short: 'h' },
    },
  }).values;
} catch (e) {
  console.error(`seediff: ${(e as Error).message}\n\n${usage}`);
  process.exit(1);
}
if (args.help) {
  console.log(usage);
  process.exit(0);
}
if (args.version) {
  console.log(JSON.parse(fs.readFileSync(path.join(here, '../package.json'), 'utf8')).version);
  process.exit(0);
}
console.log('seediff is coming soon: a GitHub-style diff of your branch, before you push.');
