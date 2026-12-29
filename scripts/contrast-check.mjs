// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Accessibility gate: pilot identity colours and core text must stay readable
// against the HUD panel and sky. WCAG ratios: graphics/large text >= 3.0,
// body text pairs >= 4.5. Fails the release when a palette regresses.
import { PLAYER_COLORS } from '../src/core/const.ts';

const lum = (hex) => {
  const c = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const PANEL = '#080e1c';
const SKY = '#0a1428';
const pairs = [
  ...PLAYER_COLORS.map((c, i) => [`pilot ${i + 1} vs panel`, c, PANEL, 3.0]),
  ['white text vs sky', '#ffffff', SKY, 4.5],
  ['soft text vs panel', '#cddcf4', PANEL, 4.5],
  ['amber alert vs sky', '#ffc86a', SKY, 3.0],
];
let failed = false;
for (const [name, fg, bg, min] of pairs) {
  const r = ratio(fg, bg);
  const ok = r >= min;
  if (!ok) failed = true;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${r.toFixed(2)} (needs ${min})`);
}
console.log(failed ? 'contrast-check: FAIL' : 'contrast-check: PASS');
process.exit(failed ? 1 : 0);
