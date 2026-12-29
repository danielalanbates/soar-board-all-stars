// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Bundle size budget: fails when the single-file web build grows past budget.
// Override with BUDGET_KB / BUDGET_GZIP_KB. Prints the top contributors too.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const budgetKb = Number(process.env.BUDGET_KB ?? 400);
const budgetGzipKb = Number(process.env.BUDGET_GZIP_KB ?? 120);
const file = 'dist/index.html';
if (!existsSync(file)) {
  console.error('FAIL dist/index.html missing (run npm run build)');
  process.exit(1);
}
const html = readFileSync(file);
const kb = html.length / 1024;
const gzipKb = gzipSync(html).length / 1024;
console.log(`dist/index.html ${kb.toFixed(1)} KB raw, ${gzipKb.toFixed(1)} KB gzip (budgets ${budgetKb}/${budgetGzipKb} KB)`);
for (const dir of ['dist/assets', 'dist-board/assets']) {
  if (!existsSync(dir)) continue;
  const parts = readdirSync(dir)
    .map((f) => ({ f, kb: statSync(`${dir}/${f}`).size / 1024 }))
    .sort((a, b) => b.kb - a.kb);
  for (const p of parts) console.log(`  ${dir}/${p.f} ${p.kb.toFixed(1)} KB`);
}
let failed = false;
if (kb > budgetKb) { console.error(`FAIL raw size ${kb.toFixed(1)} KB over budget ${budgetKb}`); failed = true; }
if (gzipKb > budgetGzipKb) { console.error(`FAIL gzip size ${gzipKb.toFixed(1)} KB over budget ${budgetGzipKb}`); failed = true; }
console.log(failed ? 'check-size: FAIL' : 'check-size: PASS');
process.exit(failed ? 1 : 0);
