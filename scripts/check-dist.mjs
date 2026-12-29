// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Build assertions: the web bundle must carry no Board SDK, and both bundles exist.
import { existsSync, readFileSync } from 'node:fs';

const web = 'dist/index.html';
const board = 'dist-board/index.html';
let failed = false;
for (const f of [web, board]) {
  if (!existsSync(f)) {
    console.error(`FAIL missing ${f} (run npm run build and npm run build:board)`);
    failed = true;
  }
}
if (!failed) {
  const html = readFileSync(web, 'utf8');
  for (const needle of ['@board.fun', 'web-sdk', 'BoardContactPhase']) {
    if (html.includes(needle)) {
      console.error(`FAIL ${web} mentions ${needle}: the web build must not embed the Board SDK`);
      failed = true;
    }
  }
  if (!html.includes('<script type="module">') || /<script[^>]+src=/.test(html)) {
    console.error('FAIL dist/index.html is not the single-file bundle (run npm run build)');
    failed = true;
  }
}
console.log(failed ? 'check-dist: FAIL' : 'check-dist: PASS (both bundles present, web bundle SDK-free)');
process.exit(failed ? 1 : 0);
