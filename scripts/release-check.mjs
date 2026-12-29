// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Release checklist automation: runs every gate and prints PASS/FAIL per gate.
// Usage: node scripts/release-check.mjs [--skip-balance] [--skip-tests] [--skip-site]
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const args = new Set(process.argv.slice(2));
const gates = [];
const run = (name, cmd) => {
  const started = Date.now();
  try {
    execFileSync(cmd[0], cmd.slice(1), { stdio: 'pipe', shell: false });
    gates.push([name, true, `${((Date.now() - started) / 1000).toFixed(0)}s`]);
  } catch (err) {
    gates.push([name, false, String(err.stdout ?? err.message).slice(-400)]);
  }
};
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

run('typecheck', [npm, 'run', 'check']);
if (!args.has('--skip-tests')) run('tests', [npm, 'test']);
run('build web', [npm, 'run', 'build']);
run('build board', [npm, 'run', 'build:board']);
run('dist assertions', ['node', 'scripts/check-dist.mjs']);
run('size budget', ['node', 'scripts/check-size.mjs']);
run('contrast gate', ['node', 'scripts/contrast-check.mjs']);
run('perf gate', ['node', 'scripts/perf-gate.mjs']);
if (!args.has('--skip-balance')) run('balance (all pilots, 1 seed)', ['node', 'scripts/balance.ts', '1']);
run('board pack dry run', ['node', 'scripts/pack-board.mjs', '--dry-run']);
if (!args.has('--skip-site')) run('site deploy check', ['node', 'scripts/check-site.mjs']);

let failed = 0;
for (const [name, ok, detail] of gates) {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name} (${detail})`);
}
try {
  const hash = createHash('sha256').update(readFileSync('dist/index.html')).digest('hex');
  console.log(`dist/index.html sha256 ${hash}`);
} catch { /* gates above already reported the missing build */ }
console.log(failed ? `release-check: ${failed} gate(s) failed` : 'release-check: ALL GATES PASS');
process.exit(failed ? 1 : 0);
