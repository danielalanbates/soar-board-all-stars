// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Folds the built script into index.html so the game is one file that runs from disk.
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const htmlPath = join(dist, 'index.html');
let html = readFileSync(htmlPath, 'utf8');
const tag = /<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/;
const found = html.match(tag);
if (!found) throw new Error('No module script found in dist/index.html');
const code = readFileSync(join(dist, found[1]), 'utf8').replaceAll('</script', '<\\/script');
html = html.replace(tag, () => `<script type="module">\n${code}</script>`);
writeFileSync(htmlPath, html);
if (readdirSync(join(dist, 'assets')).length !== 1) throw new Error('Unexpected extra assets; single-file build would lose them');
rmSync(join(dist, 'assets'), { recursive: true });
console.log(`dist/index.html is self-contained (${(html.length / 1024).toFixed(0)} KB)`);
