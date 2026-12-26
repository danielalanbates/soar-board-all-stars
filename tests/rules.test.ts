// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bankProgress, newCampaign, parseCampaign, participant, serialize } from '../src/core/campaign.ts';
import { makeEnemy } from '../src/core/enemies.ts';
import type { PilotInput } from '../src/core/types.ts';
import { ammoMax, newLoadout, sanitizeLoadout } from '../src/core/upgrades.ts';
import { World } from '../src/core/world.ts';

const at = (x: number, y: number, extra: Partial<PilotInput> = {}): PilotInput => ({ present: true, x, y, aim: 0, bomb: false, ...extra });
const solo = () => new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }]);
const run = (w: World, seconds: number, input: PilotInput | undefined) => {
  for (let i = 0; i < seconds * 60; i++) w.step(1 / 60, [input]);
};
/** A stationary armoured target directly ahead, so the guns have something to shoot. */
const target = (w: World) => {
  const e = makeEnemy(w, 'bomber', 960, 200);
  e.mode = 'cross';
  e.hp = 1e9;
  e.fireCd = 1e9;
  w.enemies.push(e);
};

test('guns spend ammunition only when there is something to shoot', () => {
  const w = solo();
  run(w, 1, at(960, 900));
  assert.equal(w.ships[0].ammo, ammoMax(w.ships[0].loadout));
  target(w);
  run(w, 0.5, at(960, 900));
  assert.ok(w.ships[0].ammo < ammoMax(w.ships[0].loadout));
});

test('an empty magazine falls back to the reserve gun', () => {
  const w = solo();
  target(w);
  w.ships[0].ammo = 0;
  w.step(1 / 60, [at(960, 900)]);
  assert.ok(w.bullets.some((b) => b.kind === 'reserve'));
});

test('a crate drifts toward a ship but must still be flown to', () => {
  const collect = (offset: number) => {
    const w = solo();
    w.ships[0].ammo = 0;
    run(w, 0.1, at(960, 900));
    w.pickups.push({ kind: 'ammo', x: 960 + offset, y: 500, vx: 0, vy: 100, t: 0 });
    run(w, 6, at(960, 900));
    return w.ships[0].ammo > 0;
  };
  assert.equal(collect(70), true, 'a near miss is pulled in');
  assert.equal(collect(230), false, 'a distant crate is not delivered');
});

test('lifting a Piece and setting it back drops a smart bomb', () => {
  const w = solo();
  const piece = at(960, 900, { piece: true });
  run(w, 0.5, piece);
  run(w, 0.3, { ...piece, present: false });
  w.step(1 / 60, [piece]);
  assert.equal(w.ships[0].loadout.bombs, 1);
});

test('a one frame tracking drop is not a bomb', () => {
  const w = solo();
  const piece = at(960, 900, { piece: true });
  run(w, 0.5, piece);
  w.step(1 / 60, [{ ...piece, present: false }]);
  w.step(1 / 60, [piece]);
  assert.equal(w.ships[0].loadout.bombs, 2);
});

test('a ship whose Piece is off the board cannot be hit', () => {
  const w = solo();
  run(w, 3, at(960, 900));
  run(w, 2, at(960, 900, { present: false }));
  w.fire(960, 900, 0, 0, 'orb');
  w.step(1 / 60, [at(960, 900, { present: false })]);
  assert.equal(w.ships[0].hull, 3);
});

test('the mission fails once the reserves are gone', () => {
  const w = solo();
  w.reserves = 0;
  w.ships[0].hull = 1;
  w.ships[0].invuln = 0;
  w.fire(960, 900, 0, 0, 'orb');
  w.step(1 / 60, [at(960, 900)]);
  w.step(1 / 60, [at(960, 900)]);
  assert.equal(w.status, 'failed');
});

test('each arrow keeps its own upgrades between missions and through a save', () => {
  const campaign = newCampaign();
  const w = new World(0, [participant(campaign, 0), participant(campaign, 2)]);
  w.ship(0)!.loadout.cannon = 3;
  w.ship(2)!.loadout.missiles = 2;
  w.status = 'cleared';
  bankProgress(campaign, w);
  const loaded = parseCampaign(serialize(campaign));
  assert.equal(loaded.level, 1);
  assert.equal(loaded.arrows[0].loadout.cannon, 3);
  assert.equal(loaded.arrows[0].loadout.missiles, 0);
  assert.equal(loaded.arrows[2].loadout.missiles, 2);
  assert.equal(loaded.arrows[1].loadout.cannon, 1);
  const next = new World(loaded.level, [participant(loaded, 0), participant(loaded, 2)]);
  assert.equal(next.ship(0)!.loadout.cannon, 3);
  assert.equal(next.ship(2)!.loadout.missiles, 2);
});

test('damaged or hostile save data is made safe', () => {
  assert.equal(parseCampaign('not json').level, 0);
  assert.equal(parseCampaign('{"version":1,"level":99}').level, 4);
  assert.deepEqual(sanitizeLoadout({ cannon: 900, rate: -4, shield: 'x' }), { ...newLoadout(), cannon: 5 });
});
