// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Plays every mission with computer pilots and prints each attempt.
// Usage: node scripts/balance.ts [seeds]
// A mission that fails three times is skipped so the run always finishes.
import { botInput } from '../src/core/bot.ts';
import { bankProgress, newCampaign, participant } from '../src/core/campaign.ts';
import { LEVELS } from '../src/core/levels.ts';
import { makeRng } from '../src/core/rng.ts';
import type { PilotInput } from '../src/core/types.ts';
import { applyUpgrade, offerUpgrades, upgradeCount } from '../src/core/upgrades.ts';
import { World } from '../src/core/world.ts';

const seeds = Number(process.argv[2] ?? 1);
for (const players of [1, 2, 3, 4]) {
  for (let seed = 1; seed <= seeds; seed++) {
    const campaign = newCampaign();
    const rng = makeRng(seed * 31);
    console.log(`pilots=${players} seed=${seed}`);
    for (let level = 0; level < LEVELS.length; level++) {
      for (let attempt = 1; attempt <= 3; attempt++) {
        const world = new World(level, Array.from({ length: players }, (_, i) => participant(campaign, i)), seed * 100 + attempt);
        let hits = 0;
        let downs = 0;
        let got = 0;
        let bossAt = -1;
        while (world.status === 'playing' && world.time < 600) {
          const inputs: (PilotInput | undefined)[] = [];
          for (const s of world.ships) inputs[s.slot] = botInput(world, s.slot);
          world.step(1 / 60, inputs);
          for (const e of world.events) {
            if (e.t === 'playerHit') hits++;
            if (e.t === 'playerDown') downs++;
            if (e.t === 'pickup') got++;
            if (e.t === 'bossDown' && bossAt < 0) bossAt = world.time;
          }
          world.events.length = 0;
        }
        console.log(
          `  M${level + 1} try${attempt} ${world.status.padEnd(7)} ${world.time.toFixed(0).padStart(4)}s boss=${bossAt >= 0 ? bossAt.toFixed(0) + 's' : '---'} hits=${hits} downs=${downs} crates=${(got / players).toFixed(1)} upgrades=${(world.ships.reduce((n, s) => n + upgradeCount(s.loadout), 0) / players).toFixed(1)} reserves=${world.reserves}`,
        );
        bankProgress(campaign, world);
        if (world.status === 'cleared') break;
      }
      for (let i = 0; i < players; i++) {
        const key = offerUpgrades(campaign.arrows[i].loadout, rng)[0];
        if (key) applyUpgrade(campaign.arrows[i].loadout, key);
      }
    }
  }
}
