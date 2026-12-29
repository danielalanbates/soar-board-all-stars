// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bankProgress, newCampaign, parseCampaign, participant, serialize } from '../src/core/campaign.ts';
import { makeEnemy } from '../src/core/enemies.ts';
import { LEVELS } from '../src/core/levels.ts';
import type { Enemy, Pickup, PickupKind, PilotInput } from '../src/core/types.ts';
import { CANNON_PATTERNS, maxHull, newLoadout, sanitizeLoadout, UPGRADE_KEYS, UPGRADES, upgradeCount } from '../src/core/upgrades.ts';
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
  w.ships[0].loadout.cannon = 10;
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
  // A bomb is kept when the sky is empty, so give the gesture a target.
  target(w);
  const piece = at(960, 900, { piece: true });
  run(w, 0.5, piece);
  run(w, 0.3, { ...piece, present: false });
  w.step(1 / 60, [piece]);
  run(w, 0.3, piece); // the bomb warns for a beat before it spends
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
  run(w, 0.5, at(960, 900));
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
  assert.deepEqual(sanitizeLoadout({ cannon: 900, rate: -4, shield: 'x' }), { ...newLoadout(), cannon: 10 });
  // A save from an earlier version keeps its upgrades and gains the new ones at zero.
  assert.deepEqual(sanitizeLoadout({ cannon: 3, ammoCap: 2 }), { ...newLoadout(), cannon: 3 });
  assert.equal(parseCampaign('{"version":1,"settings":{"volume":0.2}}').settings.music, true);
});

test('the upgrade catalog is deep: many kinds, every kind ranked to ten', () => {
  assert.ok(UPGRADE_KEYS.length >= 20, `only ${UPGRADE_KEYS.length} upgrade kinds`);
  for (const k of UPGRADE_KEYS) assert.equal(UPGRADES[k].max, 10, `${k} max`);
  assert.equal(UPGRADES.cannon.min, 1);
  const steps = UPGRADE_KEYS.filter((k) => k !== 'bombs').reduce((n, k) => n + UPGRADES[k].max - UPGRADES[k].min, 0);
  assert.ok(steps >= 150, `only ${steps} upgrade ranks to earn`);
});

test('every cannon rank mounts a different, wider spread of barrels', () => {
  const seen = new Set<string>();
  let barrels = 0;
  for (let rank = 1; rank <= 10; rank++) {
    const p = CANNON_PATTERNS[rank];
    assert.ok(p && p.length >= 1, `rank ${rank}`);
    const key = JSON.stringify(p);
    assert.ok(!seen.has(key), `rank ${rank} repeats an earlier mount`);
    seen.add(key);
    const count = p.reduce((n, o) => n + (o === 0 ? 1 : 2), 0);
    assert.ok(count >= barrels, `rank ${rank} mounts fewer barrels than the rank below`);
    barrels = count;
  }
});

test('armor and shield scale to rank ten', () => {
  const l = { ...newLoadout(), armor: 10, shield: 10 };
  assert.equal(maxHull(l), 3 + 5);
  const w = new World(0, [{ slot: 0, loadout: l, score: 0 }]);
  assert.equal(w.ships[0].shield, 10);
  assert.equal(w.ships[0].hull, 8);
});

test('piercing rounds pass through the first ship into the next', () => {
  const setup = (pierce: number) => {
    const w = solo();
    run(w, 0.1, at(960, 900));
    w.ships[0].loadout.pierce = pierce;
    const a = makeEnemy(w, 'bomber', 960, 320); a.mode = 'cross'; a.hp = 1e9; a.fireCd = 1e9; w.enemies.push(a);
    const b = makeEnemy(w, 'bomber', 960, 160); b.mode = 'cross'; b.hp = 1e9; b.fireCd = 1e9; w.enemies.push(b);
    run(w, 2, at(960, 900));
    return [a.hp < 1e9, b.hp < 1e9];
  };
  assert.deepEqual(setup(5), [true, true]);
  assert.deepEqual(setup(0), [true, false]);
});

test('splash rounds burst and hurt neighbours of the hit', () => {
  const setup = (splash: number) => {
    const w = solo();
    run(w, 0.1, at(960, 900));
    w.ships[0].loadout.splash = splash;
    const a = makeEnemy(w, 'bomber', 960, 320); a.mode = 'cross'; a.hp = 1e9; a.fireCd = 1e9; w.enemies.push(a);
    const b = makeEnemy(w, 'bomber', 1020, 320); b.mode = 'cross'; b.hp = 1e9; b.fireCd = 1e9; w.enemies.push(b);
    run(w, 1.5, at(960, 900));
    return b.hp < 1e9;
  };
  assert.equal(setup(10), true);
  assert.equal(setup(0), false);
});

test('a nova reactor pulses damage all around the ship', () => {
  const w = solo();
  run(w, 0.1, at(960, 900));
  w.ships[0].loadout.nova = 10;
  const e = makeEnemy(w, 'bomber', 960, 1040); e.mode = 'cross'; e.hp = 1e9; e.fireCd = 1e9; w.enemies.push(e);
  run(w, 9, at(960, 900));
  assert.ok(e.hp < 1e9, 'the pulse reached the ship behind');
});

test('the beam lance burns targets ahead without firing the guns', () => {
  const setup = (beam: number) => {
    const w = solo();
    run(w, 0.1, at(960, 900));
    w.ships[0].loadout.beam = beam;
    const e = makeEnemy(w, 'bomber', 960, 300); e.mode = 'cross'; e.hp = 1e9; e.fireCd = 1e9; w.enemies.push(e);
    let sawBeam = false;
    for (let i = 0; i < 180; i++) {
      w.ships[0].fireCd = 9; // hold the guns silent so only the beam can hurt it
      w.step(1 / 60, [at(960, 900)]);
      if (w.beams.length) sawBeam = true;
    }
    return [e.hp < 1e9, sawBeam];
  };
  assert.deepEqual(setup(10), [true, true]);
  assert.deepEqual(setup(0), [false, false]);
});

test('a tail gun defends the space behind the ship', () => {
  const setup = (tailgun: number) => {
    const w = solo();
    run(w, 0.1, at(960, 900));
    w.ships[0].loadout.tailgun = tailgun;
    target(w);
    let backward = false;
    for (let i = 0; i < 120; i++) {
      w.step(1 / 60, [at(960, 900)]);
      if (w.bullets.some((b) => b.vy > 300)) backward = true;
    }
    return backward;
  };
  assert.equal(setup(10), true);
  assert.equal(setup(0), false);
});

test('side pods add their own straight-firing barrels', () => {
  const setup = (sidepods: number) => {
    const w = solo();
    run(w, 0.5, at(960, 900));
    w.ships[0].loadout.sidepods = sidepods;
    w.bullets = [];
    target(w);
    run(w, 0.12, at(960, 900));
    return w.bullets.some((b) => Math.abs(b.x - 960) > 40 && Math.abs(b.x - 960) < 70);
  };
  assert.equal(setup(10), true);
  assert.equal(setup(0), false);
});

test('thrusters make the ship answer the Piece faster', () => {
  const jump = (thrusters: number) => {
    const w = solo();
    run(w, 0.5, at(960, 900));
    w.ships[0].loadout.thrusters = thrusters;
    const before = w.ships[0].x;
    w.step(1 / 60, [at(400, 900)]);
    return Math.abs(w.ships[0].x - before);
  };
  assert.ok(jump(10) > jump(0) * 1.8, `${jump(10)} vs ${jump(0)}`);
});

test('a longer reach grabs crates from further out', () => {
  const setup = (reach: number) => {
    const w = solo();
    run(w, 0.1, at(960, 900));
    w.ships[0].loadout.reach = reach;
    w.pickups.push(crate('cannon', 960 + 130, 900));
    run(w, 1.5, at(960, 900));
    return w.ships[0].loadout.cannon > 1;
  };
  assert.equal(setup(10), true);
  assert.equal(setup(0), false);
});

test('a repair rig mends the hull over time', () => {
  const setup = (regen: number) => {
    const w = solo();
    run(w, 0.1, at(960, 900));
    w.ships[0].hull = 1;
    w.ships[0].loadout.regen = regen;
    for (let i = 0; i < 60 * 9; i++) {
      w.ships[0].invuln = 9; // keep the sky out of this: only the rig may mend the hull
      w.step(1 / 60, [at(960, 900)]);
    }
    return w.ships[0].hull;
  };
  assert.ok(setup(10) > 1);
  assert.equal(setup(0), 1);
});

test('flares knock down incoming fire nearby', () => {
  const setup = (flare: number) => {
    const w = solo();
    run(w, 0.1, at(960, 900));
    w.ships[0].loadout.flare = flare;
    w.fire(1100, 900, 0, 0, 'orb');
    run(w, 3, at(960, 900));
    return w.hostiles.some((h) => h.kind === 'orb');
  };
  assert.equal(setup(10), false);
  assert.equal(setup(0), true);
});

test('scope steadies the aim onto a target off centre', () => {
  const setup = (scope: number) => {
    const w = solo();
    run(w, 0.5, at(960, 900));
    w.ships[0].loadout.scope = scope;
    w.bullets = [];
    const e = makeEnemy(w, 'bomber', 1080, 300); e.mode = 'cross'; e.hp = 1e9; e.fireCd = 1e9; w.enemies.push(e);
    run(w, 0.12, at(960, 900));
    return w.bullets[0]?.vx ?? 0;
  };
  assert.ok(setup(10) > 20, 'shots bend toward the target');
  assert.equal(setup(0), 0);
});

test('greed multiplies the score for enemy kills', () => {
  const setup = (greed: number) => {
    const w = solo();
    run(w, 0.1, at(960, 900));
    w.ships[0].loadout.greed = greed;
    const e = makeEnemy(w, 'scout', 960, 300); e.mode = 'cross'; e.fireCd = 1e9; w.enemies.push(e);
    run(w, 6, at(960, 900));
    return w.ships[0].score;
  };
  assert.ok(setup(10) > setup(0) * 2, `${setup(10)} vs ${setup(0)}`);
});

test('lucky pilots pull repaired parts from wrecks', () => {
  const w = solo();
  run(w, 0.1, at(960, 900));
  w.ships[0].loadout.lucky = 10;
  let sawRepair = false;
  for (let i = 0; i < 30; i++) {
    const e = makeEnemy(w, 'scout', 960, 250 + i * 20); e.mode = 'cross'; e.hp = 1; e.fireCd = 1e9; w.enemies.push(e);
  }
  for (let i = 0; i < 60 * 20 && !sawRepair; i++) {
    w.ships[0].invuln = 9;
    w.step(1 / 60, [at(960, 900)]);
    if (w.pickups.some((p) => p.kind === 'repair')) sawRepair = true;
  }
  assert.equal(sawRepair, true);
});

test('bounties fatten every supply drop', () => {
  const w = solo();
  w.ships[0].loadout.bounty = 10;
  w.dropCrate(960, 300);
  assert.equal(w.pickups.length, 3);
  const plain = solo();
  plain.dropCrate(960, 300);
  assert.equal(plain.pickups.length, 1);
});

test('veteran pilots arrive harder to hurt', () => {
  const w = new World(0, [{ slot: 0, loadout: { ...newLoadout(), veteran: 10 }, score: 0 }]);
  assert.ok(w.ships[0].invuln >= 6, `invuln=${w.ships[0].invuln}`);
});
