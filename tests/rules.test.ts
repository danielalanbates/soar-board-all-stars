// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bankProgress, newCampaign, parseCampaign, participant, serialize } from '../src/core/campaign.ts';
import { makeEnemy } from '../src/core/enemies.ts';
import { LEVELS } from '../src/core/levels.ts';
import type { Enemy, Pickup, PickupKind, PilotInput } from '../src/core/types.ts';
import { newLoadout, sanitizeLoadout, upgradeCount } from '../src/core/upgrades.ts';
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

const crate = (kind: PickupKind, x = 960, y = 700): Pickup => ({ kind, x, y, vx: 0, vy: 100, t: 0 });

test('guns never run dry, and hold fire on an empty sky', () => {
  const w = solo();
  run(w, 1, at(960, 900));
  assert.equal(w.bullets.length, 0);
  target(w);
  run(w, 90, at(960, 900));
  assert.ok(w.bullets.length > 0);
});

test('a crate upgrades the ship that flies over it', () => {
  const w = solo();
  run(w, 0.1, at(960, 900));
  w.pickups.push(crate('cannon', 960, 880));
  run(w, 0.5, at(960, 900));
  assert.equal(w.ships[0].loadout.cannon, 2);
});

test('a crate for a maxed upgrade gives a different one', () => {
  const w = solo();
  run(w, 0.1, at(960, 900));
  w.ships[0].loadout.cannon = 5;
  const before = upgradeCount(w.ships[0].loadout) + w.ships[0].loadout.bombs;
  w.pickups.push(crate('cannon', 960, 880));
  run(w, 0.5, at(960, 900));
  assert.equal(upgradeCount(w.ships[0].loadout) + w.ships[0].loadout.bombs, before + 1);
});

test('armor adds a hit and power adds damage', () => {
  const w = solo();
  run(w, 0.1, at(960, 900));
  w.pickups.push(crate('armor', 960, 880));
  run(w, 0.5, at(960, 900));
  assert.equal(w.ships[0].hull, 4);
  target(w);
  run(w, 0.05, at(960, 900));
  const plain = w.bullets[0].damage;
  w.ships[0].loadout.power = 3;
  w.bullets = [];
  run(w, 0.3, at(960, 900));
  assert.ok(Math.abs(w.bullets.at(-1)!.damage - plain * 1.6) < 1e-9);
});

test('a supply plane drops one upgrade crate for each pilot', () => {
  const w = new World(0, [0, 1, 2].map((slot) => ({ slot, loadout: newLoadout(), score: 0 })));
  const kinds: string[] = [];
  for (let i = 0; i < 60 * 25; i++) {
    w.step(1 / 60, []);
    for (const e of w.events) if (e.t === 'crateDrop') kinds.push(w.pickups.at(-1)!.kind);
    w.events.length = 0;
    if (w.time > 11 && w.time < 12) w.enemies = w.enemies.filter((e) => e.kind === 'supply');
  }
  assert.equal(kinds.length, 3);
  assert.ok(kinds.every((k) => k !== 'repair'), 'unhurt pilots are sent upgrades');
});

test('most enemy ships fire back', () => {
  for (let level = 0; level < LEVELS.length; level++) {
    const w = new World(level, [{ slot: 0, loadout: newLoadout(), score: 0 }], 3);
    const seen = new Map<number, Enemy>();
    const s = w.ships[0];
    while (!w.boss && w.time < 400) {
      // A ship that cannot be hurt and does not shoot, so every enemy gets its chance.
      s.invuln = s.fireCd = s.missileCd = s.droneCd = 9;
      w.step(1 / 60, [at(960, 900)]);
      for (const e of w.enemies) seen.set(e.id, e);
      w.events.length = 0;
    }
    const ships = [...seen.values()].filter((e) => !['mine', 'missile', 'supply'].includes(e.kind));
    const fired = ships.filter((e) => e.shots > 0).length;
    assert.ok(fired / ships.length > 0.7, `mission ${level + 1}: ${fired} of ${ships.length}`);
  }
});

test('a crate drifts toward a ship but must still be flown to', () => {
  const collect = (offset: number) => {
    const w = solo();
    run(w, 0.1, at(960, 900));
    w.pickups.push(crate('cannon', 960 + offset, 500));
    run(w, 6, at(960, 900));
    return w.ships[0].loadout.cannon > 1;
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
  // A save from an earlier version keeps its upgrades and gains the new ones at zero.
  assert.deepEqual(sanitizeLoadout({ cannon: 3, ammoCap: 2 }), { ...newLoadout(), cannon: 3 });
  assert.equal(parseCampaign('{"version":1,"settings":{"volume":0.2}}').settings.music, true);
});
