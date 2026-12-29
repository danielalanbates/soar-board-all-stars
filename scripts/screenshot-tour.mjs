// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Screenshot tour: title, a demo flight on every mission, and each boss.
// Uses headless Chrome when present; output lands in shots/ for review.
// Usage: node scripts/screenshot-tour.mjs [outDir]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const out = process.argv[2] ?? 'shots';
mkdirSync(out, { recursive: true });
const page = pathToFileURL(`${process.cwd()}/dist/index.html`).href;
const chromeCandidates = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'google-chrome',
  'chromium',
  'chromium-browser',
];
const chrome = chromeCandidates.find((c) => c.includes('/') ? existsSync(c) : true);
if (!chrome) {
  console.error('FAIL no Chrome/Chromium found for the screenshot tour');
  process.exit(1);
}

const shots = [
  ['title', ''],
  ...[1, 2, 3, 4, 5].map((n) => [`mission${n}-demo`, `?demo=2&level=${n}`]),
  ...[1, 2, 3, 4, 5].map((n) => [`boss${n}`, `?demo=2&level=${n}&boss=1`]),
];
for (const [name, query] of shots) {
  const file = `${out}/${name}.png`;
  execFileSync(chrome, [
    '--headless=new',
    '--disable-gpu-sandbox',
    '--no-sandbox',
    '--hide-scrollbars',
    '--window-size=1920,1080',
    '--virtual-time-budget=9000',
    `--screenshot=${file}`,
    `${page}${query}`,
  ], { stdio: 'pipe' });
  console.log(`wrote ${file}`);
}
console.log('screenshot-tour: PASS');
