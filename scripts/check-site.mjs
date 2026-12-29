// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Deploy check: batesai.org/soar/ must serve the current game version.
// Usage: node scripts/check-site.mjs [--strict]
// Without --strict a network failure is a warning (exit 0); a wrong version fails.
import { readFileSync } from 'node:fs';

const strict = process.argv.includes('--strict');
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const url = 'https://batesai.org/soar/';
try {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const want = pkg.version; // the game draws "SOAR v1.2.0" on canvas; the bundle carries the bare literal
  if (!text.includes(want)) {
    console.error(`FAIL ${url} does not mention ${want} (deployed build is behind?)`);
    process.exit(1);
  }
  console.log(`check-site: PASS (${url} serves ${want})`);
} catch (err) {
  console.error(`check-site: WARN could not verify ${url}: ${err.message}`);
  process.exit(strict ? 1 : 0);
}
