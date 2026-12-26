// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Computer pilots fly the whole campaign, so no mission or boss can silently become unwinnable.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { botInput } from '../src/core/bot.ts';
import { bankProgress, newCampaign, participant } from '../src/core/campaign.ts';
import { LEVELS } from '../src/core/levels.ts';
import { makeRng } from '../src/core/rng.ts';
import type { PilotInput } from '../src/core/types.ts';
import { applyUpgrade, offerUpgrades } from '../src/core/upgrades.ts';
import { World } from '../src/core/world.ts';

for (const players of [1, 2, 3, 4]) {
  test(`${players} pilot campaign can be finished`, () => {
    const campaign = newCampaign();
    const rng = makeRng(players);
    for (let level = 0; level < LEVELS.length; level++) {
      let cleared = false;
      for (let attempt = 1; attempt <= 3 && !cleared; attempt++) {
        const world = new World(level, Array.from({ length: players }, (_, i) => participant(campaign, i)), players * 100 + attempt);
        let bossSeen = false;
        while (world.status === 'playing' && world.time < 480) {
          const inputs: (PilotInput | undefined)[] = [];
          for (const s of world.ships) inputs[s.slot] = botInput(world, s.slot);
          world.step(1 / 60, inputs);
          bossSeen ||= world.boss !== null;
          world.events.length = 0;
        }
        assert.notEqual(world.status, 'playing', `mission ${level + 1} never ended`);
        cleared = world.status === 'cleared';
        if (cleared) assert.ok(bossSeen, 'a mission ends with its boss');
        bankProgress(campaign, world);
      }
      assert.ok(cleared, `mission ${level + 1} was not cleared in three attempts`);
      for (let i = 0; i < players; i++) {
        const key = offerUpgrades(campaign.arrows[i].loadout, rng)[0];
        if (key) applyUpgrade(campaign.arrows[i].loadout, key);
      }
    }
  });
}
