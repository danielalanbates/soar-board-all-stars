// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Performance gate (sim side): mission 5's boss fight with 4 bot pilots must
// step fast enough to leave render headroom inside a 16.7 ms frame. Render fps
// on Board hardware is item 931 (needs the console); this gate catches sim
// regressions in CI. Override with PERF_STEP_MS (default 8).
import { botInput } from '../src/core/bot.ts';
import { newCampaign, participant } from '../src/core/campaign.ts';
import { World } from '../src/core/world.ts';

const budgetMs = Number(process.env.PERF_STEP_MS ?? 8);
const campaign = newCampaign();
const world = new World(4, [0, 1, 2, 3].map((i) => participant(campaign, i)), 99);
world.skipToBoss();
let guard = 0;
while (!world.boss && guard++ < 60 * 30) world.step(1 / 60, []);
if (!world.boss) {
  console.error('FAIL boss never arrived on mission 5');
  process.exit(1);
}
guard = 0;
while (world.boss?.entering && guard++ < 60 * 20) world.step(1 / 60, []);

const seconds = 30;
const steps = seconds * 60;
let ran = 0;
const start = performance.now();
for (let i = 0; i < steps && world.status === 'playing'; i++) {
  const inputs = world.ships.map((s) => botInput(world, s.slot));
  world.step(1 / 60, inputs);
  ran++;
}
const elapsed = performance.now() - start;
const perStep = elapsed / Math.max(1, ran);
console.log(`mission 5 boss, 4 bot pilots: ${perStep.toFixed(2)} ms/step over ${ran} steps (${(ran / 60).toFixed(0)}s sim, budget ${budgetMs} ms)`);
const fails = perStep > budgetMs || world.status === 'failed';
console.log(fails ? 'perf-gate: FAIL' : 'perf-gate: PASS');
process.exit(fails ? 1 : 0);
