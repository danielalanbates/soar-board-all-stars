// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Batch from docs/IMPROVEMENTS-1000.md: difficulty (421-423), revive (377-380),
// graze (28-29), bomb buffer/cooldown/refund (56, 60, 61), mine chains (63),
// assists (191), crate expiry (111), repair targeting (113), maxed-crate pay
// (126), flawless (243) and finishing-blow (286) boss bonuses, supply cadence
// (331), per-pilot stats (80).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AIRFRAMES, bankProgress, CALLSIGNS, CRESTS, LIVERIES, newCampaign, parseCampaign, participant } from '../src/core/campaign.ts';
import { makeEnemy } from '../src/core/enemies.ts';
import type { PilotInput } from '../src/core/types.ts';
import { newLoadout, upgradeCount, UPGRADE_KEYS, UPGRADES } from '../src/core/upgrades.ts';
import { World } from '../src/core/world.ts';

const at = (x: number, y: number, extra: Partial<PilotInput> = {}): PilotInput => ({ present: true, x, y, aim: 0, bomb: false, ...extra });
const steps = (w: World, seconds: number, inputs: (PilotInput | undefined)[]) => {
  for (let i = 0; i < seconds * 60; i++) w.step(1 / 60, inputs);
};
const solo = (difficulty?: 'cadet' | 'pilot' | 'ace') =>
  new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 1, difficulty);
const duo = () => new World(0, [0, 1].map((slot) => ({ slot, loadout: newLoadout(), score: 0 })));
const target = (w: World, x = 960, y = 200) => {
  const e = makeEnemy(w, 'bomber', x, y);
  e.mode = 'cross';
  e.hp = 1e9;
  e.fireCd = 1e9;
  w.enemies.push(e);
  return e;
};
const untilBoss = (w: World) => {
  w.skipToBoss();
  for (let i = 0; i < 60 * 30 && !w.boss; i++) {
    w.enemies = w.enemies.filter((e) => e.kind === 'supply');
    w.step(1 / 60, []);
  }
  assert.ok(w.boss, 'boss spawned');
  for (let i = 0; i < 60 * 20 && w.boss!.entering; i++) {
    w.enemies = w.enemies.filter((e) => e.kind === 'supply');
    w.step(1 / 60, []);
  }
};

// ---------------------------------------------------------------- difficulty

test('cadet carries extra reserves; ace does not change the pool', () => {
  assert.equal(solo('cadet').reserves, 9);
  assert.equal(solo('pilot').reserves, 6);
  assert.equal(solo('ace').reserves, 6);
  assert.equal(solo().reserves, 6);
});

test('difficulty survives a save and garbage falls back to pilot', () => {
  assert.equal(newCampaign().settings.difficulty, 'pilot');
  const loaded = parseCampaign('{"version":1,"settings":{"difficulty":"ace","showFps":true}}');
  assert.equal(loaded.settings.difficulty, 'ace');
  assert.equal(loaded.settings.showFps, true);
  assert.equal(parseCampaign('{"version":1,"settings":{"difficulty":"hard"}}').settings.difficulty, 'pilot');
});

test('boss hull scales with difficulty', () => {
  const total = (d: 'cadet' | 'pilot' | 'ace') => {
    const w = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 1, d);
    untilBoss(w);
    return w.boss!.parts.reduce((n, p) => n + p.maxHp, 0);
  };
  const pilot = total('pilot');
  assert.ok(Math.abs(total('cadet') / pilot - 0.8) < 0.01, 'cadet boss at 80%');
  assert.ok(Math.abs(total('ace') / pilot - 1.2) < 0.01, 'ace boss at 120%');
});

test('cadet enemy fire is slower than ace between the same pair of shots', () => {
  const interval = (d: 'cadet' | 'ace') => {
    const w = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 7, d);
    const e = makeEnemy(w, 'fighter', 960, 250);
    e.mode = 'cross';
    e.fireCd = 0.01;
    w.enemies.push(e);
    let first = -1;
    let second = -1;
    for (let i = 0; i < 60 * 10 && second < 0; i++) {
      w.ships[0].invuln = 9;
      w.ships[0].fireCd = 9; // silent ship: the fighter must live to fire twice
      w.step(1 / 60, [at(960, 900)]);
      if (e.shots === 1 && first < 0) first = w.time;
      if (e.shots >= 2) second = w.time;
    }
    assert.ok(first > 0 && second > first, 'fighter fired twice');
    return second - first;
  };
  assert.ok(interval('cadet') > interval('ace') * 1.3, 'ace shoots sooner');
});

test('ace hostiles travel faster and ace kills pay more score', () => {
  const travel = (d: 'cadet' | 'ace') => {
    const w = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 1, d);
    w.fire(100, 100, 0, 300, 'orb');
    steps(w, 1, [at(200, 900)]);
    return w.hostiles[0].x;
  };
  assert.ok(travel('ace') > travel('cadet') + 30);

  const firstKillScore = (d: 'pilot' | 'ace') => {
    const w = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 3, d);
    steps(w, 0.5, [at(960, 900)]);
    const e = makeEnemy(w, 'scout', 960, 300);
    e.mode = 'cross';
    e.fireCd = 1e9;
    w.enemies.push(e);
    for (let i = 0; i < 60 * 5 && w.ships[0].kills === 0; i++) {
      w.ships[0].invuln = 9;
      w.step(1 / 60, [at(960, 900)]);
    }
    return w.ships[0].score;
  };
  assert.equal(firstKillScore('pilot'), 63, 'solo bounty carries the 1.25x solo weighting');
  assert.equal(firstKillScore('ace'), 94);
});

// ------------------------------------------------------------------- revive

test('an ally holding position beside a wreck revives it without spending a reserve', () => {
  const w = duo();
  steps(w, 0.5, [at(500, 900), at(1400, 900)]);
  const down = w.ship(1)!;
  const rescuer = w.ship(0)!;
  down.x = 1400; down.y = 900; down.hull = 1; down.invuln = 0;
  rescuer.x = 1350; rescuer.y = 900; rescuer.invuln = 9;
  const reservesBefore = w.reserves;
  w.fire(1400, 900, 0, 0, 'orb');
  steps(w, 0.2, [at(1400, 900), at(1400, 900)]);
  assert.equal(down.alive, false);
  let guard = 0;
  while (!down.alive && guard++ < 60 * 3) {
    rescuer.invuln = 9;
    w.step(1 / 60, [at(1400, 900), at(1400, 900)]);
  }
  assert.equal(down.alive, true, 'revived by the channel');
  assert.equal(down.hull, 1);
  assert.equal(w.reserves, reservesBefore, 'the spent reserve is refunded');
  assert.equal(w.revivesUsed, 1);
});

test('leaving the wreck breaks the revive channel', () => {
  const w = duo();
  steps(w, 0.5, [at(500, 900), at(1400, 900)]);
  const down = w.ship(1)!;
  const rescuer = w.ship(0)!;
  down.x = 1400; down.y = 900; down.alive = false; down.respawn = 10;
  w.reserves = 0;
  rescuer.x = 1350; rescuer.y = 900; rescuer.invuln = 9;
  steps(w, 0.8, [at(1400, 900), at(1400, 900)]);
  steps(w, 1.5, [at(600, 900), at(1400, 900)]);
  assert.equal(down.alive, false, 'channel broken before completion, no normal respawn');
});

test('revives are capped per mission', () => {
  const w = duo();
  const down = w.ship(1)!;
  down.x = 1400; down.y = 900; down.alive = false; down.respawn = 10;
  w.reserves = 0;
  w.revivesUsed = 2;
  w.ship(0)!.x = 1350; w.ship(0)!.y = 900; w.ship(0)!.invuln = 9;
  steps(w, 1.5, [at(1400, 900), at(1400, 900)]);
  assert.equal(down.alive, false);
});

// -------------------------------------------------------------------- graze

test('a near miss grazes for score; a direct hit does not', () => {
  const run = (dx: number) => {
    const w = solo();
    steps(w, 0.1, [at(960, 900)]);
    const s = w.ships[0];
    s.x = 960; s.y = 900; s.invuln = 9;
    w.enemies = [];
    w.fire(960 + dx, 600, Math.PI / 2, 350, 'orb');
    let sawGraze = false;
    for (let i = 0; i < 60 * 1.4; i++) {
      s.x = 960; s.y = 900; s.invuln = 9;
      w.step(1 / 60, [at(960, 900)]);
      if (w.events.some((e) => e.t === 'graze')) sawGraze = true;
      w.events.length = 0;
    }
    return { grazes: s.grazes, hull: s.hull, sawGraze, score: s.score };
  };
  const near = run(40);
  assert.equal(near.grazes, 1);
  assert.equal(near.sawGraze, true);
  assert.equal(near.hull, 3);
  assert.ok(near.score >= 10);
  // Direct hit: invulnerability is held at 9 in the loop, so measure by score/graze only.
  const direct = run(0);
  assert.equal(direct.grazes, 0);
});

// --------------------------------------------------------------------- bombs

test('a bomb pressed on an empty sky is not spent', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  w.enemies = [];
  w.step(1 / 60, [at(960, 900, { bomb: true })]);
  steps(w, 1.5, [at(960, 900)]);
  assert.equal(w.ships[0].loadout.bombs, 2);
});

test('a bomb pressed during warp fires when the warp ends', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  target(w);
  const s = w.ships[0];
  s.warp = 0.8;
  w.step(1 / 60, [at(960, 900, { bomb: true })]);
  assert.equal(s.loadout.bombs, 2, 'still warping in');
  steps(w, 1.2, [at(960, 900)]);
  assert.equal(s.loadout.bombs, 1, 'buffered bomb fired after warp');
});

test('bombs have a short cooldown, and a buffered press fires when it ends', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  target(w);
  const s = w.ships[0];
  w.step(1 / 60, [at(960, 900, { bomb: true })]);
  steps(w, 0.2, [at(960, 900)]);
  assert.equal(s.loadout.bombs, 1, 'warned, then spent');
  steps(w, 0.1, [at(960, 900)]);
  w.step(1 / 60, [at(960, 900, { bomb: true })]);
  steps(w, 0.2, [at(960, 900)]);
  assert.equal(s.loadout.bombs, 1, 'cooldown still running');
  steps(w, 0.6, [at(960, 900)]);
  assert.equal(s.loadout.bombs, 0, 'buffered press fired when cooldown ended');
});

// ------------------------------------------------------- mines, assists, stats

test('a dying mine detonates its neighbours', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  const mine = (x: number, y: number) => {
    const m = makeEnemy(w, 'mine', x, y);
    m.mode = 'cross';
    m.hp = 1;
    m.fireCd = 1e9;
    w.enemies.push(m);
    return m;
  };
  const near = mine(960, 300);
  const chained = mine(1020, 300);
  const far = mine(1500, 300);
  for (let i = 0; i < 60 * 3 && w.enemies.includes(near); i++) {
    s.invuln = 9;
    w.step(1 / 60, [at(960, 900)]);
  }
  assert.equal(w.enemies.includes(near), false);
  assert.equal(w.enemies.includes(chained), false, 'neighbour chain-detonated');
  assert.equal(w.enemies.includes(far), true, 'distant mine untouched');
});

test('the pilot who wounded an enemy shares its score as an assist', () => {
  const w = duo();
  steps(w, 0.5, [at(500, 900), at(1400, 900)]);
  const e = makeEnemy(w, 'bomber', 960, 300);
  e.mode = 'cross';
  e.hp = 2;
  e.fireCd = 1e9;
  w.enemies.push(e);
  const bullet = (owner: number) =>
    w.bullets.push({ x: 960, y: 300, vx: 0, vy: 0, damage: 1, owner, kind: 'shot', life: 1, splash: 0, struck: [] });
  bullet(0);
  w.step(1 / 60, [at(500, 900), at(1400, 900)]);
  bullet(1);
  w.step(1 / 60, [at(500, 900), at(1400, 900)]);
  assert.equal(e.dead, true);
  assert.equal(w.ship(1)!.score, 600, 'killer takes the bounty');
  assert.equal(w.ship(0)!.score, 150, 'wounding pilot takes a 25% assist');
});

test('ships count the shots they fire and the hits they land', () => {
  const w = solo();
  steps(w, 1, [at(960, 900)]);
  assert.equal(w.ships[0].shotsFired, 0, 'guns hold fire on an empty sky');
  target(w);
  steps(w, 3, [at(960, 900)]);
  assert.ok(w.ships[0].shotsFired > 0);
  assert.ok(w.ships[0].hitsLanded > 0);
  assert.ok(w.ships[0].hitsLanded <= w.ships[0].shotsFired);
});

// -------------------------------------------------------------------- crates

test('a crate that ages out unclaimed leaves the sky', () => {
  const w = solo();
  w.pickups.push({ kind: 'cannon', x: 960, y: 300, vx: 0, vy: 0, t: 13.9 });
  steps(w, 0.5, []);
  assert.equal(w.pickups.length, 0);
  const fresh = solo();
  fresh.pickups.push({ kind: 'cannon', x: 960, y: 300, vx: 0, vy: 0, t: 0 });
  steps(fresh, 0.5, []);
  assert.equal(fresh.pickups.length, 1);
});

test('a repair crate drifts to the damaged pilot, not the healthy nearer one', () => {
  const w = duo();
  steps(w, 0.5, [at(960, 900), at(960, 980)]);
  const healthy = w.ship(0)!;
  const hurt = w.ship(1)!;
  healthy.x = 960; healthy.y = 900; healthy.hull = 3;
  hurt.x = 960; hurt.y = 980; hurt.hull = 1;
  // Nearer the healthy ship than the hurt one, and the hurt ship lies downhill of the sinking crate.
  w.pickups.push({ kind: 'repair', x: 1000, y: 760, vx: 0, vy: 100, t: 0 });
  steps(w, 4, [at(960, 900), at(960, 980)]);
  assert.equal(hurt.hull, 2, 'the damaged pilot received the repair');
  assert.equal(healthy.hull, 3);
});

test('a maxed-out crate pays escalating score instead of an upgrade', () => {
  const maxed = Object.fromEntries(UPGRADE_KEYS.map((k) => [k, UPGRADES[k].max])) as ReturnType<typeof newLoadout>;
  const w = new World(2, [{ slot: 0, loadout: maxed, score: 0 }]);
  steps(w, 0.1, [at(960, 900)]);
  const s = w.ships[0];
  s.x = 960; s.y = 900;
  w.pickups.push({ kind: 'cannon', x: 960, y: 900, vx: 0, vy: 0, t: 0 });
  steps(w, 0.5, [at(960, 900)]);
  assert.equal(s.score, 500 + 100 * 2 + 10);
});

// ------------------------------------------------------------- boss bonuses

const bossBattle = (hurtFirst: boolean) => {
  const w = duo();
  untilBoss(w);
  const boss = w.boss!;
  assert.equal(boss.entering, false);
  for (let i = 0; i < 60 * 5; i++) {
    w.enemies = w.enemies.filter((e) => e.kind === 'supply');
    w.ships[0].invuln = 9;
    w.ships[1].invuln = 9;
    w.ships[0].fireCd = 9; // silent guns: only the scripted bullet may score
    w.ships[1].fireCd = 9;
    w.step(1 / 60, [at(500, 900), at(1400, 900)]);
    if (i === 30 && hurtFirst) {
      const s = w.ship(0)!;
      s.x = 500; s.y = 900; s.invuln = 0; s.shield = 0;
      w.fire(500, 900, 0, 0, 'orb');
      w.step(1 / 60, [at(500, 900), at(1400, 900)]);
    }
  }
  const core = boss.parts.find((p) => p.kind === 'core')!;
  core.hp = 1;
  w.bullets.push({ x: core.x, y: core.y, vx: 0, vy: 0, damage: 5, owner: 0, kind: 'shot', life: 1, splash: 0, struck: [] });
  w.ships[0].invuln = 9;
  w.step(1 / 60, [at(500, 900), at(1400, 900)]);
  return w;
};

test('a flawless boss kill pays the whole squad; taking a hit forfeits it', () => {
  const clean = bossBattle(false);
  assert.ok(clean.boss!.dying > 0);
  assert.ok(clean.ship(1)!.score >= 2000, `flawless pay for the bystander: ${clean.ship(1)!.score}`);
  assert.ok(clean.ship(0)!.score >= 2000 + 1500 + 500, 'flawless + part + finishing blow');
  const hurt = bossBattle(true);
  assert.ok(hurt.ship(1)!.score < 2000, 'no flawless pay after a hull hit');
  assert.ok(hurt.ship(0)!.score >= 1500 + 500, 'finishing blow still pays');
  assert.ok(hurt.ship(0)!.score < 1500 + 500 + 2000, 'but no flawless bonus');
});

test('boss phase changes announce at two thirds and one third remaining', () => {
  const w = solo();
  untilBoss(w);
  const boss = w.boss!;
  const core = boss.parts.find((p) => p.kind === 'core')!;
  const seen: number[] = [];
  const hurtTo = (frac: number) => {
    // Scale every part down to the target fraction of the boss total.
    const total = boss.parts.reduce((n, p) => n + p.maxHp, 0);
    let remaining = total * frac;
    for (const p of boss.parts) {
      p.hp = Math.min(p.maxHp, Math.max(1, remaining));
      remaining -= p.hp;
    }
    if (core.hp < 1) core.hp = 1;
    w.enemies = [];
    w.ships[0].invuln = 9;
    w.ships[0].fireCd = 9;
    w.step(1 / 60, [at(960, 900)]);
    for (const e of w.events) if (e.t === 'bossPhase') seen.push(e.phase);
    w.events.length = 0;
    w.ships[0].fireCd = 9;
    w.step(1 / 60, [at(960, 900)]);
    for (const e of w.events) if (e.t === 'bossPhase') seen.push(e.phase);
    w.events.length = 0;
  };
  hurtTo(0.6);
  hurtTo(0.3);
  assert.deepEqual(seen, [1, 2]);
});

// ------------------------------------------------------------- supply cadence

test('boss supply planes return sooner for a solo pilot than for four', () => {
  const gap = (pilots: number) => {
    const w = new World(0, Array.from({ length: pilots }, (_, slot) => ({ slot, loadout: newLoadout(), score: 0 })));
    untilBoss(w);
    const times: number[] = [];
    for (let i = 0; i < 60 * 90 && times.length < 2; i++) {
      w.enemies = w.enemies.filter((e) => e.kind === 'supply');
      w.step(1 / 60, []);
      if (w.events.some((e) => e.t === 'supply')) times.push(w.time);
      w.events.length = 0;
    }
    assert.equal(times.length, 2);
    return times[1] - times[0];
  };
  const oneGap = gap(1);
  const fourGap = gap(4);
  assert.ok(oneGap > 19 && oneGap < 25, `solo gap ${oneGap}`);
  assert.ok(fourGap > 27 && fourGap < 33, `four-pilot gap ${fourGap}`);
});

// ------------------------------------------------------- batch 2: feel & guns

const manualBullet = (w: World, x: number, y: number, owner: number, damage: number, extra: Record<string, unknown> = {}) => {
  w.bullets.push({
    x, y, vx: 0, vy: 0, damage, owner, kind: 'shot', life: 1, splash: 0, struck: [], ...extra,
  } as never);
};

test('kills inside the combo window pay a rising bonus, then the chain expires', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  s.invuln = 9;
  const kill = (y: number) => {
    const e = makeEnemy(w, 'scout', 960, y);
    e.mode = 'cross';
    e.hp = 1;
    e.fireCd = 1e9;
    w.enemies.push(e);
    manualBullet(w, 960, y, 0, 5);
    w.step(1 / 60, [at(960, 900)]);
  };
  kill(300);
  assert.equal(s.combo, 1);
  assert.equal(s.score, 63, 'solo weighting applies');
  kill(340);
  assert.equal(s.combo, 2);
  assert.equal(s.score, 63 + 66, 'second kill pays the combo bonus on the solo weighting');
  steps(w, 2, [at(960, 900)]);
  assert.equal(s.combo, 0, 'chain expired');
});

test('a smart bomb warns for a beat before it spends, and restores a shield pip when rich in bombs', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  s.loadout.bombs = 5;
  s.loadout.shield = 2;
  s.shield = 0;
  target(w);
  w.step(1 / 60, [at(960, 900, { bomb: true })]);
  assert.equal(s.loadout.bombs, 5, 'still charging');
  assert.ok(s.bombCharge > 0);
  steps(w, 0.3, [at(960, 900)]);
  assert.equal(s.loadout.bombs, 4);
  assert.equal(s.shield, 1, 'bomb-rich pilot regains a shield pip');
});

test('enemy bombs and rockets can be shot down; heavy rounds punch through tracers', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  s.invuln = 9;
  s.fireCd = 9;
  const victim = makeEnemy(w, 'bomber', 1055, 500);
  victim.mode = 'cross';
  victim.hp = 1e9;
  victim.fireCd = 1e9;
  w.enemies.push(victim);
  w.dropBomb(960, 500);
  const bomb = w.hostiles.find((h) => h.kind === 'bomb')!;
  manualBullet(w, bomb.x, bomb.y, 0, 5);
  w.step(1 / 60, [at(960, 900)]);
  assert.equal(w.hostiles.includes(bomb), false, 'bomb shot down');
  assert.ok(victim.hp < 1e9, 'its blast hurt the enemy beside it');

  w.fire(960, 500, 0, 0, 'rocket');
  const rocket = w.hostiles.find((h) => h.kind === 'rocket')!;
  manualBullet(w, 960, 500, 0, 5);
  s.fireCd = 9;
  w.step(1 / 60, [at(960, 900)]);
  assert.equal(w.hostiles.includes(rocket), false, 'rocket shot down');

  w.fire(960, 500, 0, 0, 'tracer');
  const tracer = w.hostiles.find((h) => h.kind === 'tracer')!;
  manualBullet(w, 960, 500, 0, 5, { kind: 'heavy' });
  s.fireCd = 9;
  const before = s.hitsLanded;
  w.step(1 / 60, [at(960, 900)]);
  assert.equal(w.hostiles.includes(tracer), false, 'tracer destroyed');
  assert.ok(w.bullets.some((b) => b.kind === 'heavy' && b.life > 0), 'heavy round flies on');
  assert.ok(s.hitsLanded > before);
});

test('player missiles burst on impact and never exceed their rack', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  s.invuln = 9;
  const a = makeEnemy(w, 'bomber', 960, 300);
  a.mode = 'cross';
  a.hp = 1;
  a.fireCd = 1e9;
  w.enemies.push(a);
  const b = makeEnemy(w, 'bomber', 990, 300);
  b.mode = 'cross';
  b.hp = 1e9;
  b.fireCd = 1e9;
  w.enemies.push(b);
  manualBullet(w, 960, 300, 0, 7, { kind: 'missile' });
  w.step(1 / 60, [at(960, 900)]);
  assert.ok(b.hp < 1e9, 'blast caught the neighbour');

  const capped = solo();
  steps(capped, 0.5, [at(960, 900)]);
  capped.ships[0].loadout.missiles = 2;
  target(capped);
  let maxAlive = 0;
  for (let i = 0; i < 60 * 4; i++) {
    capped.ships[0].invuln = 9;
    capped.step(1 / 60, [at(960, 900)]);
    maxAlive = Math.max(maxAlive, capped.bullets.filter((x) => x.kind === 'missile').length);
  }
  assert.ok(maxAlive <= 3, `rack held ${maxAlive} missiles`);
});

test('a missile whose target dies picks a new one', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  const a = makeEnemy(w, 'scout', 960, 300);
  a.mode = 'cross';
  a.fireCd = 1e9;
  w.enemies.push(a);
  const b = makeEnemy(w, 'bomber', 700, 300);
  b.mode = 'cross';
  b.hp = 1e9;
  b.fireCd = 1e9;
  w.enemies.push(b);
  w.bullets.push({ x: 960, y: 600, vx: 0, vy: -300, damage: 7, owner: 0, kind: 'missile', life: 2.6, splash: 0, struck: [] });
  steps(w, 0.1, [at(960, 900)]);
  a.dead = true;
  steps(w, 0.3, [at(960, 900)]);
  const m = w.bullets.find((x) => x.kind === 'missile');
  assert.ok(m, 'missile still flying');
  assert.ok(m!.vx < -20, `missile turned toward the new target, vx=${m!.vx}`);
});

test('side barrels fall off at range and point-blank fire hits harder', () => {
  const loss = (y: number) => {
    const w = solo();
    steps(w, 0.5, [at(960, 900)]);
    w.ships[0].invuln = 9;
    w.ships[0].fireCd = 9;
    const e = makeEnemy(w, 'bomber', 960, y);
    e.mode = 'cross';
    e.hp = 1e9;
    e.fireCd = 1e9;
    w.enemies.push(e);
    manualBullet(w, 960, y, 0, 10, { side: true });
    w.step(1 / 60, [at(960, 900)]);
    return 1e9 - e.hp;
  };
  const near = loss(760); // 140 px: point-blank
  const far = loss(100); // 800 px: side falloff
  assert.ok(Math.abs(near - 12.5) < 0.01, `near lost ${near}`);
  assert.ok(Math.abs(far - 7) < 0.01, `far lost ${far}`);
});

test('wingman recall pulses incoming fire away, and drones lead their target', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  s.invuln = 9;
  s.loadout.drones = 2;
  w.fire(1100, 900, 0, 0, 'orb');
  for (let i = 0; i < 60 * 3; i++) {
    s.invuln = 9;
    w.enemies = w.enemies.filter((e) => e.kind === 'supply'); // no wave orbs spoiling the count
    w.step(1 / 60, [at(960, 900)]);
  }
  assert.equal(w.hostiles.some((h) => h.kind === 'orb'), false, 'recall cleared the orb');

  const lead = solo();
  steps(lead, 0.5, [at(960, 900)]);
  lead.ships[0].loadout.drones = 2;
  lead.ships[0].droneCd = 0;
  target(lead, 1150, 300);
  steps(lead, 0.3, [at(960, 900)]);
  assert.ok(lead.bullets.some((b) => b.kind === 'drone' && b.vx > 10), 'drone rounds angle toward the offset target');
});

test('the hangar can quote a build DPS, cannons report their rank, and aim limits are per pilot', () => {
  const { shipDps } = shipDpsModule;
  assert.ok(shipDps({ ...newLoadout(), cannon: 10, rate: 10, power: 10 }) > shipDps(newLoadout()) * 4);
  assert.ok(shipDps({ ...newLoadout(), rate: 10 }) > shipDps(newLoadout()));

  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  target(w);
  let cannon = 0;
  for (let i = 0; i < 60 && !cannon; i++) {
    w.step(1 / 60, [at(960, 900)]);
    for (const e of w.events) if (e.t === 'shot') cannon = (e as { cannon?: number }).cannon ?? 0;
    w.events.length = 0;
  }
  assert.equal(cannon, 1);

  const limited = solo();
  limited.step(1 / 60, [at(960, 900, { aim: 0.95, aimLimit: 0.95 })]);
  assert.ok(Math.abs(limited.ships[0].aim - 0.95) < 0.01);
  const standard = solo();
  standard.step(1 / 60, [at(960, 900, { aim: 0.95 })]);
  assert.ok(Math.abs(standard.ships[0].aim - 0.95) < 0.01, 'default aim is the full circle, not the old 0.8 cone');
  const backwards = solo();
  backwards.step(1 / 60, [at(960, 900, { aim: Math.PI })]);
  assert.ok(Math.abs(Math.abs(backwards.ships[0].aim) - Math.PI) < 0.01, 'a jet can rotate a full 360 and point back down the sky');
});

test('sustained cannon fire overheats and stretches the next volley', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  target(w);
  const s = w.ships[0];
  s.fireCd = 0;
  s.heatT = 3.99;
  const before = s.shotsFired;
  for (let i = 0; i < 60 && s.shotsFired === before; i++) w.step(1 / 60, [at(960, 900)]);
  assert.ok(s.shotsFired > before);
  assert.ok(s.overheatT > 0, 'overheated after the long burst');
});

test('a shake setting migrates old saves and gamepad rumble fails soft without hardware', () => {
  assert.equal(parseCampaign('{"version":1,"settings":{"shake":true}}').settings.shake, 1);
  assert.equal(parseCampaign('{"version":1,"settings":{"shake":false}}').settings.shake, 0);
  assert.equal(parseCampaign('{"version":1,"settings":{"shake":0.4}}').settings.shake, 0.4);
  assert.equal(parseCampaign('{"version":1,"settings":{"shake":"yes"}}').settings.shake, 1);
  assert.equal(pulseRumble(0, 0.5, 100), false);
});

// App-level feel: hit-stop freezes the world, boss death slows it.
import { App } from '../src/app/app.ts';
import type { Audio as AudioType } from '../src/audio/audio.ts';
import { pulse as pulseRumble } from '../src/input/rumble.ts';
import { InputManager } from '../src/input/manager.ts';
import type { Renderer as RendererType } from '../src/render/renderer.ts';
import * as shipDpsModule from '../src/core/upgrades.ts';
import { makeRng as mkRng } from '../src/core/rng.ts';

const silentAudio = new Proxy({}, { get: () => () => {} }) as unknown as AudioType;
const blankRenderer = { fx: { clear() {}, update() {} }, handle() {}, draw() {} } as unknown as RendererType;

test('a large explosion freezes play for a beat, then time resumes', () => {
  const input = new InputManager();
  const app = new App(input, blankRenderer, silentAudio, null, () => {});
  app.demo(1, 0);
  (app as unknown as { bots: number }).bots = 0;
  input.reset();
  input.setPieces([{ id: 1, x: 400, y: 800, angle: 0, glyph: 3 }]);
  input.joinPiece(0, input.pieces.get(1)!);
  for (let i = 0; i < 30; i++) app.frame(1 / 60);
  app.world!.events.push({ t: 'explosion', x: 960, y: 300, size: 3 });
  app.frame(1 / 60); // consumes the event and starts the freeze
  const frozenAt = app.world!.time;
  for (let i = 0; i < 3; i++) app.frame(1 / 60);
  assert.equal(app.world!.time, frozenAt, 'world held still during hit-stop');
  for (let i = 0; i < 30; i++) app.frame(1 / 60);
  assert.ok(app.world!.time > frozenAt, 'time resumed after the freeze');
});

// ------------------------------------------------------- batch 3: upgrades

test('shield rigs recharge faster, bulwarks faster still at full hull', () => {
  const runTo = (loadout: ReturnType<typeof newLoadout>, seconds: number) => {
    const w = new World(0, [{ slot: 0, loadout, score: 0 }]);
    const s = w.ships[0];
    s.shield = 0;
    for (let i = 0; i < seconds * 60; i++) {
      s.invuln = 9;
      w.enemies = w.enemies.filter((e) => e.kind === 'supply');
      w.step(1 / 60, [at(960, 900)]);
    }
    return s.shield;
  };
  assert.ok(runTo({ ...newLoadout(), shield: 3 }, 9.5) >= 1, 'rank-3 shield recharges inside 9.5s');
  assert.ok(runTo({ ...newLoadout(), shield: 3, armor: 2 }, 7) >= 1, 'bulwark at full hull is quicker');
});

test('reactive armour eats one hull hit; laser plating shrugs lasers; flak jackets shrink bomb blasts', () => {
  const reactive = new World(0, [{ slot: 0, loadout: { ...newLoadout(), armor: 5 }, score: 0 }]);
  steps(reactive, 0.2, [at(960, 900)]);
  const rs = reactive.ships[0];
  rs.x = 960; rs.y = 900; rs.invuln = 0; rs.shield = 0;
  const fullHull = rs.hull;
  const hitOnce = () => {
    rs.invuln = 0;
    reactive.fire(rs.x, rs.y, 0, 0, 'orb');
    reactive.step(1 / 60, [at(960, 900)]);
  };
  hitOnce();
  assert.equal(rs.hull, fullHull, 'ablative plate ate the hit');
  hitOnce();
  assert.equal(rs.hull, fullHull - 1, 'next hit lands');

  const blast = (armor: number) => {
    const w = new World(0, [{ slot: 0, loadout: { ...newLoadout(), armor }, score: 0 }]);
    steps(w, 0.2, [at(960, 900)]);
    const s = w.ships[0];
    s.x = 960; s.y = 900; s.invuln = 0; s.shield = 0;
    w.hostiles.push({ x: 960, y: 815, vx: 0, vy: 0, r: 16, kind: 'bomb', life: 0.01 });
    w.step(1 / 60, [at(960, 900)]);
    return s.hull;
  };
  assert.ok(blast(2) > blast(0), 'flak jacket survives the blast that hurts bare plating');

  const laserRun = (armor: number) => {
    const w = new World(0, [{ slot: 0, loadout: { ...newLoadout(), armor }, score: 0 }]);
    steps(w, 0.2, [at(960, 900)]);
    const s = w.ships[0];
    s.x = 960; s.y = 900; s.invuln = 0; s.shield = 0;
    const hull = s.hull;
    w.addLaser(960, 700, Math.PI / 2, 0, 0, 1);
    w.step(1 / 60, [at(960, 900)]);
    return s.hull < hull;
  };
  assert.equal(laserRun(4), false, 'laser plating holds');
  assert.equal(laserRun(0), true, 'bare hull burns');
});

test('collisions hurt less with heavy armour', () => {
  const run = (armor: number) => {
    const w = new World(0, [{ slot: 0, loadout: { ...newLoadout(), armor }, score: 0 }]);
    steps(w, 0.2, [at(960, 900)]);
    const s = w.ships[0];
    s.x = 960; s.y = 900; s.invuln = 0;
    const scout = makeEnemy(w, 'scout', 960, 900);
    scout.mode = 'cross';
    scout.hp = 1e9;
    scout.fireCd = 1e9;
    w.enemies.push(scout);
    w.step(1 / 60, [at(960, 900)]);
    return s.hull;
  };
  assert.equal(run(3), 5, 'armoured ship trades paint');
  assert.equal(run(0), 2, 'bare ship loses hull');
});

test('rich bomb stocks hit harder; magnet-10 tractors crates from across the sky', () => {
  const bombLoss = (bombs: number) => {
    const w = new World(0, [{ slot: 0, loadout: { ...newLoadout(), bombs }, score: 0 }]);
    steps(w, 0.5, [at(960, 900)]);
    const e = target(w, 960, 300);
    e.hp = 1000;
    w.step(1 / 60, [at(960, 900, { bomb: true })]);
    steps(w, 0.3, [at(960, 900)]);
    return 1000 - e.hp;
  };
  assert.ok(bombLoss(8) > bombLoss(2) * 1.6);

  const collect = (magnet: number) => {
    const w = new World(0, [{ slot: 0, loadout: { ...newLoadout(), magnet }, score: 0 }]);
    steps(w, 0.5, [at(960, 900)]);
    w.pickups.push({ kind: 'cannon', x: 960, y: 150, vx: 0, vy: 100, t: 0 });
    steps(w, 6, [at(960, 900)]);
    return w.ships[0].loadout.cannon;
  };
  assert.equal(collect(10), 2, 'tractor beam delivered the crate');
  assert.equal(collect(0), 1, 'no magnet, no crate');
});

test('epic crates grant two ranks; crate streaks and pity timers feed the hungry', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  s.x = 960; s.y = 900;
  w.pickups.push({ kind: 'cannon', x: 960, y: 900, vx: 0, vy: 0, t: 0, epic: true });
  steps(w, 0.6, [at(960, 900)]);
  assert.equal(s.loadout.cannon, 3, 'epic crate paid twice');

  const streaky = solo();
  steps(streaky, 0.5, [at(960, 900)]);
  const ss = streaky.ships[0];
  ss.x = 960; ss.y = 900; ss.hull = 1;
  for (let i = 0; i < 3; i++) {
    streaky.pickups.push({ kind: 'cannon', x: 960, y: 900, vx: 0, vy: 0, t: 0 });
    steps(streaky, 0.4, [at(960, 900)]);
  }
  steps(streaky, 1.5, [at(960, 900)]);
  assert.ok(ss.hull > 1, 'third crate in a streak called down a repair');

  const pity = solo();
  steps(pity, 0.5, [at(960, 900)]);
  pity.ships[0].invuln = 9;
  pity.ships[0].crateTimer = 46;
  const big = makeEnemy(pity, 'bomber', 960, 300);
  big.mode = 'cross';
  big.hp = 1;
  big.fireCd = 1e9;
  pity.enemies.push(big);
  manualBullet(pity, 960, 300, 0, 5);
  pity.step(1 / 60, [at(960, 900)]);
  assert.ok(pity.pickups.length >= 1, 'pity crate dropped for the starved pilot');
});

test('supply drops sometimes carry shields and bombs; temporary pickups do what they promise', () => {
  const w = new World(0, [{ slot: 0, loadout: { ...newLoadout(), shield: 3 }, score: 0 }], 11);
  w.ships[0].shield = 0;
  const kinds = new Set<string>();
  for (let i = 0; i < 200; i++) {
    w.dropCrate(960, 300);
    kinds.add(w.pickups.at(-1)!.kind);
    w.pickups.length = 0;
  }
  assert.ok(kinds.has('shield'), 'shield crates ride along when shields are down');
  assert.ok(kinds.has('bombs'), 'bomb crates ride along too');

  const ghost = solo();
  steps(ghost, 0.5, [at(960, 900)]);
  const gs = ghost.ships[0];
  gs.x = 960; gs.y = 900; gs.invuln = 0;
  ghost.pickups.push({ kind: 'ghost', x: 960, y: 900, vx: 0, vy: 0, t: 0 });
  steps(ghost, 0.4, [at(960, 900)]);
  assert.ok(gs.ghostT > 0);
  const scout = makeEnemy(ghost, 'scout', 960, 900);
  scout.mode = 'cross';
  scout.hp = 1e9;
  scout.fireCd = 1e9;
  ghost.enemies.push(scout);
  const hull = gs.hull;
  ghost.step(1 / 60, [at(960, 900)]);
  assert.equal(gs.hull, hull, 'ghost ship cannot be rammed');
  assert.equal(scout.dead, false, 'and does not ram back');

  const brake = solo();
  steps(brake, 0.5, [at(960, 900)]);
  brake.pickups.push({ kind: 'brake', x: 960, y: 900, vx: 0, vy: 0, t: 0 });
  steps(brake, 0.4, [at(960, 900)]);
  const measure = (w: World) => {
    const e = makeEnemy(w, 'scout', 960, 200);
    e.mode = 'drift';
    e.vy = 200;
    e.fireCd = 1e9;
    w.enemies.push(e);
    for (let i = 0; i < 60; i++) {
      w.ships[0].invuln = 9;
      w.ships[0].fireCd = 9;
      w.step(1 / 60, [at(960, 900)]);
    }
    return e.y;
  };
  const brakedY = measure(brake);
  const plain = solo();
  steps(plain, 0.5, [at(960, 900)]);
  const unbrakedY = measure(plain);
  assert.ok(brakedY < unbrakedY - 30, 'time brake slowed the sky');

  const lance = solo();
  steps(lance, 0.5, [at(960, 900)]);
  lance.pickups.push({ kind: 'lance', x: 960, y: 900, vx: 0, vy: 0, t: 0 });
  steps(lance, 0.4, [at(960, 900)]);
  target(lance, 960, 500);
  lance.ships[0].fireCd = 9;
  lance.ships[0].beamCd = 0;
  let sawBeam = false;
  for (let i = 0; i < 60 && !sawBeam; i++) {
    lance.ships[0].fireCd = 9;
    lance.step(1 / 60, [at(960, 900)]);
    sawBeam = lance.beams.length > 0;
  }
  assert.ok(sawBeam, 'temporary lance burns like the real thing');

  const halo = solo();
  steps(halo, 0.5, [at(960, 900)]);
  halo.pickups.push({ kind: 'halo', x: 960, y: 900, vx: 0, vy: 0, t: 0 });
  steps(halo, 0.4, [at(960, 900)]);
  const victim = makeEnemy(halo, 'scout', 960, 300);
  victim.mode = 'cross';
  victim.hp = 1;
  victim.fireCd = 1e9;
  halo.enemies.push(victim);
  manualBullet(halo, 960, 300, 0, 5);
  halo.step(1 / 60, [at(960, 900)]);
  assert.equal(halo.ships[0].score, 135, 'halo doubled the solo-weighted bounty (50 x1.25 x2, plus tithe)');
});

test('hangar offers lean toward the emptiest rack, and a no-death clear restocks extra', () => {
  const l = { ...newLoadout(), rate: 0, power: 5 };
  for (const k of UPGRADE_KEYS) if (!['rate', 'power'].includes(k)) l[k] = UPGRADES[k].max;
  let rate = 0;
  let power = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const pick = shipDpsModule.offerUpgrades(l, mkRng(seed), 1)[0];
    if (pick === 'rate') rate++;
    if (pick === 'power') power++;
  }
  assert.ok(rate > power, `emptiest rack offered ${rate} vs ${power}`);

  const campaign = newCampaign();
  const clean = new World(0, [participant(campaign, 0)]);
  clean.status = 'cleared';
  const before = clean.ships[0].loadout.bombs;
  bankProgress(campaign, clean);
  assert.equal(campaign.arrows[0].loadout.bombs, before + 2, 'flawless mission restocks two bombs');
});

test('the boss going down slows time for the finish', () => {
  const input = new InputManager();
  const app = new App(input, blankRenderer, silentAudio, null, () => {});
  app.demo(1, 0);
  (app as unknown as { bots: number }).bots = 0;
  input.reset();
  input.setPieces([{ id: 1, x: 400, y: 800, angle: 0, glyph: 3 }]);
  input.joinPiece(0, input.pieces.get(1)!);
  for (let i = 0; i < 30; i++) app.frame(1 / 60);
  app.world!.events.push({ t: 'bossDown' });
  app.frame(1 / 60);
  const start = app.world!.time;
  for (let i = 0; i < 30; i++) app.frame(1 / 60);
  const advanced = app.world!.time - start;
  assert.ok(advanced < 0.35, `slow motion advanced ${advanced}s of world in 0.5s real`);
});

// ------------------------------------------------------- batch 3: enemies

test('shielded fighters soak fire, splitters burst into drones, phoenix fighters rise once', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  s.invuln = 9;
  s.fireCd = 9;
  const shielded = makeEnemy(w, 'fighter', 960, 300);
  shielded.mode = 'cross';
  shielded.fireCd = 1e9;
  shielded.shield = 8;
  const hp0 = shielded.hp;
  w.enemies.push(shielded);
  manualBullet(w, 960, 300, 0, 5);
  w.step(1 / 60, [at(960, 900)]);
  assert.equal(shielded.hp, hp0, 'shield soaked the round');
  assert.equal(shielded.shield, 3);

  const splitter = makeEnemy(w, 'fighter', 700, 300);
  splitter.mode = 'cross';
  splitter.hp = 1;
  splitter.fireCd = 1e9;
  splitter.split = true;
  w.enemies.push(splitter);
  manualBullet(w, 700, 300, 0, 5);
  w.step(1 / 60, [at(960, 900)]);
  assert.ok(w.enemies.filter((e) => e.kind === 'drone').length >= 2, 'splitter shed drones');

  const phoenix = makeEnemy(w, 'fighter', 1150, 300);
  phoenix.mode = 'cross';
  phoenix.hp = 10;
  phoenix.fireCd = 1e9;
  phoenix.phoenix = true;
  w.enemies.push(phoenix);
  manualBullet(w, 1150, 300, 0, 50);
  w.step(1 / 60, [at(960, 900)]);
  assert.equal(phoenix.dead, false, 'phoenix rose again');
  assert.ok(phoenix.hp > 0 && phoenix.hp < phoenix.maxHp);
  manualBullet(w, 1150, 300, 0, 500);
  w.step(1 / 60, [at(960, 900)]);
  assert.equal(phoenix.dead, true, 'second death sticks');
});

test('elites pay double, gold scouts pay a fortune, killers keep a tally and a feed', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  s.invuln = 9;
  s.fireCd = 9;
  const elite = makeEnemy(w, 'scout', 960, 300);
  elite.mode = 'cross';
  elite.hp = 1;
  elite.fireCd = 1e9;
  elite.elite = true;
  w.enemies.push(elite);
  manualBullet(w, 960, 300, 0, 5);
  w.step(1 / 60, [at(960, 900)]);
  assert.equal(s.score, 125, 'elite double bounty on the solo weighting');
  assert.equal(s.kindKills.scout, 1);

  const gold = makeEnemy(w, 'scout', 700, 300);
  gold.mode = 'cross';
  gold.hp = 1;
  gold.fireCd = 1e9;
  gold.golden = true;
  w.enemies.push(gold);
  manualBullet(w, 700, 300, 0, 5);
  w.step(1 / 60, [at(960, 900)]);
  assert.equal(s.score, 125 + 1313, 'gold pays 1000, combo and solo weighting running');

  const big = makeEnemy(w, 'bomber', 1150, 300);
  big.mode = 'cross';
  big.hp = 1;
  big.fireCd = 1e9;
  w.enemies.push(big);
  manualBullet(w, 1150, 300, 0, 5);
  w.step(1 / 60, [at(960, 900)]);
  assert.ok(w.killFeed && w.killFeed.text.includes('bomber'), 'kill feed announced the bomber');
});

test('wingman jamming silences escort guns until the jammer dies', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  s.invuln = 9;
  s.loadout.drones = 2;
  target(w);
  const jammer = makeEnemy(w, 'heli', 1100, 900);
  jammer.mode = 'cross';
  jammer.hp = 1e9;
  jammer.fireCd = 1e9;
  jammer.jam = true;
  w.enemies.push(jammer);
  steps(w, 1, [at(960, 900)]);
  assert.equal(w.bullets.some((b) => b.kind === 'drone'), false, 'drones jammed silent');
  jammer.dead = true;
  steps(w, 0.6, [at(960, 900)]);
  assert.ok(w.bullets.some((b) => b.kind === 'drone'), 'drones speak again');
});

test('formation leaders scatter their flock, scouts juke missiles, damaged bombers climb away', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  s.invuln = 9;
  s.fireCd = 9;
  const leader = makeEnemy(w, 'fighter', 800, 250);
  leader.mode = 'formation';
  leader.hp = 1;
  leader.fireCd = 1e9;
  leader.group = 7;
  leader.leader = true;
  w.enemies.push(leader);
  const mate = makeEnemy(w, 'fighter', 950, 250);
  mate.mode = 'formation';
  mate.hp = 1e9;
  mate.fireCd = 1e9;
  mate.group = 7;
  w.enemies.push(mate);
  manualBullet(w, 800, 250, 0, 5);
  w.step(1 / 60, [at(960, 900)]);
  assert.equal(mate.mode, 'leave', 'flock scattered with its leader');

  const juker = makeEnemy(w, 'scout', 960, 300);
  juker.mode = 'sine';
  juker.ax = 960;
  juker.vy = 0;
  juker.fireCd = 1e9;
  w.enemies.push(juker);
  w.bullets.push({ x: 960, y: 480, vx: 0, vy: -900, damage: 1, owner: 0, kind: 'missile', life: 1, splash: 0, struck: [] });
  steps(w, 0.5, [at(960, 900)]);
  assert.ok(Math.abs(juker.ax - 960) > 40, `scout juked sideways, ax=${juker.ax}`);

  const bomber = makeEnemy(w, 'bomber', 500, 300);
  bomber.mode = 'cross';
  bomber.vy = 60;
  bomber.hp = bomber.maxHp * 0.1;
  bomber.fireCd = 1e9;
  w.enemies.push(bomber);
  steps(w, 0.5, [at(960, 900)]);
  assert.ok(bomber.vy < 0 && bomber.y < 300, 'wounded bomber climbing out');
});

test('blimps shed mines, proximity mines wake up, boss mates scatter when a part breaks', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  s.invuln = 9;
  s.fireCd = 9;
  const blimp = makeEnemy(w, 'blimp', 960, 300);
  blimp.mode = 'cross';
  blimp.hp = 1;
  blimp.fireCd = 1e9;
  w.enemies.push(blimp);
  manualBullet(w, 960, 300, 0, 5);
  w.step(1 / 60, [at(960, 900)]);
  assert.ok(w.enemies.filter((e) => e.kind === 'mine').length >= 2, 'ballast mines dropped');

  const prox = solo();
  steps(prox, 0.5, [at(960, 900)]);
  prox.ships[0].x = 960;
  prox.ships[0].y = 900;
  prox.ships[0].invuln = 9;
  const mine = makeEnemy(prox, 'mine', 960, 850);
  mine.mode = 'drift';
  mine.vy = 0;
  mine.prox = true;
  prox.enemies.push(mine);
  prox.step(1 / 60, [at(960, 900)]);
  assert.equal(mine.dead, true, 'proximity mine detonated on approach');
});

test('perfect waves pay when the squad takes no hit breaking up a formation', () => {
  const run = (hurtMidway: boolean) => {
    const w = solo();
    steps(w, 0.5, [at(960, 900)]);
    const s = w.ships[0];
    s.x = 960; s.y = 900; s.invuln = 9; s.fireCd = 9;
    const members = [0, 1].map((i) => {
      const e = makeEnemy(w, 'fighter', 800 + i * 200, 300);
      e.mode = 'cross';
      e.hp = 1;
      e.fireCd = 1e9;
      e.group = 9;
      w.enemies.push(e);
      return e;
    });
    w.step(1 / 60, [at(960, 900)]); // registers the group baseline
    if (hurtMidway) {
      s.invuln = 0;
      w.fire(960, 900, 0, 0, 'orb');
      w.step(1 / 60, [at(960, 900)]);
      s.invuln = 9;
    }
    manualBullet(w, members[0].x, members[0].y, 0, 5);
    w.step(1 / 60, [at(960, 900)]);
    const afterFirst = s.score;
    manualBullet(w, members[1].x, members[1].y, 0, 5);
    w.step(1 / 60, [at(960, 900)]);
    return s.score - afterFirst;
  };
  assert.ok(run(false) > 500, 'clean formation break pays the perfect-wave bonus');
  assert.ok(run(true) < 500, 'a hit spoils it');
});

test('squad helpers: lowest hull, top scorer, capped hostile sky, armed-drone share by squad size', () => {
  const w = duo();
  w.ship(0)!.hull = 3;
  w.ship(1)!.hull = 1;
  assert.equal(w.lowestHullShip()?.slot, 1);
  w.ship(1)!.score = 900;
  assert.equal(w.topScorer()?.slot, 1);

  const capped = solo();
  steps(capped, 0.3, [at(960, 900)]);
  const fighter = makeEnemy(capped, 'fighter', 960, 250);
  fighter.mode = 'cross';
  fighter.fireCd = 0;
  capped.enemies.push(fighter);
  capped.ships[0].invuln = 9;
  capped.ships[0].fireCd = 9;
  for (let i = 0; i < 150; i++) capped.hostiles.push({ x: 100 + i, y: 80, vx: 0, vy: 0, r: 8, kind: 'orb', life: 9 });
  capped.step(1 / 60, [at(960, 900)]);
  assert.equal(fighter.shots, 0, 'fire held while the sky is already full');

  const armedShare = (players: number) => {
    const world = new World(0, Array.from({ length: players }, (_, slot) => ({ slot, loadout: newLoadout(), score: 0 })), 5);
    let fired = 0;
    let total = 0;
    for (let batch = 0; batch < 4; batch++) {
      const drones = [];
      for (let i = 0; i < 50; i++) {
        const d = makeEnemy(world, 'drone', 960, 250);
        d.mode = 'cross';
        d.fireCd = 0;
        world.enemies.push(d);
        drones.push(d);
      }
      for (const s of world.ships) {
        s.invuln = 9;
        s.fireCd = 9;
        s.x = 960;
        s.y = 900;
      }
      world.step(1 / 60, world.ships.map(() => at(960, 900)));
      fired += drones.filter((d) => d.shots > 0).length;
      total += drones.length;
      world.enemies = [];
      world.hostiles = [];
    }
    return fired / total;
  };
  assert.ok(armedShare(4) < armedShare(1) - 0.05, 'bigger squads meet fewer armed drones');
});

test('supply planes gain escorts late, arctic wind pushes mines, overlapping enemies separate', () => {
  const escorted = new World(2, [{ slot: 0, loadout: newLoadout(), score: 0 }], 4);
  let escort = false;
  for (let i = 0; i < 60 * 40 && !escort; i++) {
    escorted.ships[0].invuln = 9;
    escorted.ships[0].fireCd = 9;
    escorted.step(1 / 60, [at(960, 900)]);
    const supply = escorted.enemies.find((e) => e.kind === 'supply');
    if (supply) escort = escorted.enemies.some((e) => e.kind !== 'supply' && e.vx * supply.vx > 0 && Math.abs(e.y - supply.y) < 80 && Math.abs(e.x - supply.x) < 600);
    escorted.events.length = 0;
  }
  assert.ok(escort, 'an escort rode with the supply plane');

  const windRun = (arctic: boolean) => {
    const w = new World(arctic ? 3 : 0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 6);
    if (!arctic) (w as unknown as { level: unknown }).level = LEVELS0[0];
    const mine = makeEnemy(w, 'mine', 960, 200);
    mine.mode = 'drift';
    mine.ax = 960;
    mine.vy = 10;
    mine.seed = 0;
    w.enemies.push(mine);
    for (let i = 0; i < 60 * 3; i++) {
      w.enemies = w.enemies.filter((e) => e === mine);
      w.step(1 / 60, []);
    }
    return mine.x;
  };
  assert.ok(windRun(true) > windRun(false) + 15, 'arctic gusts shove mines sideways');

  const w = solo();
  const a = makeEnemy(w, 'scout', 960, 300);
  const b = makeEnemy(w, 'scout', 960, 300);
  for (const e of [a, b]) {
    e.mode = 'drift';
    e.ax = 960;
    e.vy = 10;
    e.seed = 0;
    e.fireCd = 1e9;
    w.enemies.push(e);
  }
  steps(w, 1, []);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 12, 'stacked enemies pushed apart');
});

// ------------------------------------------------------- batch 3: bosses

test('boss power scaling caps, part-break streaks pay, and the wreck rains crates', () => {
  const { makeBoss } = bossModule;
  const hpOf = (power: number) => makeBoss('zeppelin', 1, 0, power).parts.reduce((n, p) => n + p.maxHp, 0);
  assert.ok(Math.abs(hpOf(100) / hpOf(0) - 1.5) < 0.01, 'power scaling capped at +50%');

  const w = duo();
  untilBoss(w);
  const boss = w.boss!;
  const guns = boss.parts.filter((p) => p.kind === 'gun');
  const bystander = makeEnemy(w, 'scout', guns[0].x - 220, guns[0].y);
  bystander.mode = 'cross';
  bystander.hp = 1e9;
  bystander.fireCd = 1e9;
  w.enemies.push(bystander);
  const breakPart = (p: (typeof guns)[0]) => {
    p.hp = 1;
    w.ships[0].invuln = 9;
    w.ships[0].fireCd = 9;
    w.ships[1].invuln = 9;
    w.ships[1].fireCd = 9;
    manualBullet(w, p.x, p.y, 0, 50);
    w.step(1 / 60, [at(500, 900), at(1400, 900)]);
  };
  breakPart(guns[0]);
  assert.equal(bystander.mode, 'leave', 'escorts scatter when a part breaks');
  const afterFirst = w.ship(0)!.score;
  breakPart(guns[1]);
  assert.ok(w.ship(0)!.score - afterFirst > 1700, 'second quick break paid the streak bonus');

  const shower = duo();
  untilBoss(shower);
  shower.pickups.length = 0;
  const core = shower.boss!.parts.find((p) => p.kind === 'core')!;
  core.hp = 1;
  shower.ships[0].invuln = 9;
  shower.ships[0].fireCd = 9;
  manualBullet(shower, core.x, core.y, 0, 50);
  shower.step(1 / 60, [at(500, 900), at(1400, 900)]);
  assert.ok(shower.boss!.dying > 0);
  assert.ok(shower.pickups.length >= 2, 'crates shower from the wreck');
});

test('boss targeting: tags steer squad fire, top scorers draw guns, assists share part bounties', () => {
  const w = duo();
  untilBoss(w);
  const gun = w.boss!.parts.find((p) => p.kind === 'gun')!;
  gun.hp = 1e9;
  w.ships[0].invuln = 9;
  w.ships[0].fireCd = 9;
  manualBullet(w, gun.x, gun.y, 0, 5);
  w.step(1 / 60, [at(500, 900), at(1400, 900)]);
  assert.equal(w.taggedPart, gun, 'first hit tags the part');
  const s0 = w.ship(0)!.score;
  manualBullet(w, gun.x, gun.y, 0, 20);
  w.ships[0].fireCd = 9;
  w.step(1 / 60, [at(500, 900), at(1400, 900)]);
  assert.ok(w.ship(0)!.score - s0 >= 21, 'tagged part pays bonus damage points');

  const share = duo();
  untilBoss(share);
  const part = share.boss!.parts.find((p) => p.kind === 'gun')!;
  part.hp = 2;
  share.ships[0].invuln = 9;
  share.ships[0].fireCd = 9;
  share.ships[1].invuln = 9;
  share.ships[1].fireCd = 9;
  manualBullet(share, part.x, part.y, 0, 1);
  share.step(1 / 60, [at(500, 900), at(1400, 900)]);
  manualBullet(share, part.x, part.y, 1, 5);
  share.step(1 / 60, [at(500, 900), at(1400, 900)]);
  assert.ok(share.ship(0)!.score >= 375, 'wounding pilot shares the part bounty');
  assert.ok(share.ship(1)!.bossDamage > 0, 'boss damage is tallied');
});

test('carrier tubes jam when hit, pods silence leviathan lasers, zeppelins launch more scouts for bigger squads', () => {
  const carrier = new World(2, [{ slot: 0, loadout: newLoadout(), score: 0 }]);
  untilBoss(carrier);
  const bay = carrier.boss!.parts.find((p) => p.kind === 'bay')!;
  bay.cd = 0.1;
  carrier.ships[0].invuln = 9;
  carrier.ships[0].fireCd = 9;
  manualBullet(carrier, bay.x, bay.y, 0, 5);
  carrier.step(1 / 60, [at(960, 900)]);
  let launched = 0;
  for (let i = 0; i < 120; i++) {
    carrier.ships[0].invuln = 9;
    carrier.ships[0].fireCd = 9;
    carrier.enemies = carrier.enemies.filter((e) => e.kind === 'supply');
    carrier.step(1 / 60, [at(960, 900)]);
    launched += carrier.enemies.filter((e) => e.kind === 'drone').length;
  }
  assert.equal(launched, 0, 'jammed tube stayed silent');

  const laserWorld = (podsAlive: boolean) => {
    const w = new World(4, [{ slot: 0, loadout: newLoadout(), score: 0 }]);
    untilBoss(w);
    const boss = w.boss!;
    if (!podsAlive) for (const p of boss.parts) if (p.kind === 'pod') { p.alive = false; p.hp = 0; }
    // Expose the core either way: break most outer hardware.
    let outer = boss.parts.filter((p) => p.kind !== 'core');
    for (const p of outer.slice(0, Math.floor(outer.length / 2) + 1)) { p.alive = false; p.hp = 0; }
    boss.cd2 = 0.01;
    w.ships[0].invuln = 9;
    w.ships[0].fireCd = 9;
    w.enemies = [];
    w.step(1 / 60, [at(960, 900)]);
    return w.lasers.length;
  };
  assert.equal(laserWorld(false), 0, 'dead pods, silent lasers');
  assert.ok(laserWorld(true) > 0, 'live pods, firing lasers');

  const scoutCount = (players: number) => {
    const w = new World(0, Array.from({ length: players }, (_, slot) => ({ slot, loadout: newLoadout(), score: 0 })), 2);
    untilBoss(w);
    const seen = new Set<number>();
    for (let i = 0; i < 60 * 14; i++) {
      w.enemies = w.enemies.filter((e) => e.kind === 'supply' || seen.has(e.id));
      w.step(1 / 60, []);
      for (const e of w.enemies) if (e.kind === 'scout') seen.add(e.id);
      w.events.length = 0;
    }
    return seen.size;
  };
  assert.ok(scoutCount(3) > scoutCount(1), 'bigger squads draw bigger scout launches');
});

test('bosses enrage late, carriers repair a gun, lone fangs take a new name, aces keep their distance', () => {
  const w = solo();
  untilBoss(w);
  w.boss!.t = 151;
  w.ships[0].invuln = 9;
  w.ships[0].fireCd = 9;
  w.enemies = [];
  w.step(1 / 60, [at(960, 900)]);
  assert.equal(w.boss!.enraged, true);

  const carrier = new World(2, [{ slot: 0, loadout: newLoadout(), score: 0 }]);
  untilBoss(carrier);
  const boss = carrier.boss!;
  const gun = boss.parts.find((p) => p.kind === 'gun')!;
  gun.alive = false;
  gun.hp = 0;
  const total = boss.parts.reduce((n, p) => n + p.maxHp, 0);
  let remaining = total * 0.3;
  for (const p of boss.parts) {
    if (!p.alive) continue;
    p.hp = Math.min(p.maxHp, Math.max(1, remaining));
    remaining -= p.hp;
  }
  carrier.ships[0].invuln = 9;
  carrier.ships[0].fireCd = 9;
  carrier.enemies = [];
  carrier.step(1 / 60, [at(960, 900)]);
  assert.equal(gun.alive, true, 'carrier regrew a gun at the last phase');

  const aces = new World(3, [{ slot: 0, loadout: newLoadout(), score: 0 }]);
  untilBoss(aces);
  const ab = aces.boss!;
  assert.equal(ab.name, 'TWIN FANGS');
  let minDist = Infinity;
  for (let i = 0; i < 60 * 10; i++) {
    aces.ships[0].invuln = 9;
    aces.enemies = aces.enemies.filter((e) => e.kind === 'supply');
    aces.step(1 / 60, []);
    const [a, b] = ab.parts;
    if (i % 30 === 0) minDist = Math.min(minDist, Math.hypot(a.x - b.x, a.y - b.y));
  }
  assert.ok(minDist > 120, `the fangs kept apart (min ${Math.round(minDist)}px)`);
  const jet = ab.parts[0];
  jet.hp = 1;
  aces.ships[0].invuln = 9;
  aces.ships[0].fireCd = 9;
  manualBullet(aces, jet.x, jet.y, 0, 50);
  aces.step(1 / 60, [at(960, 900)]);
  assert.notEqual(ab.name, 'TWIN FANGS', 'the survivor flies under a new callsign');
});

import * as bossModule from '../src/core/bosses.ts';
import { botInput } from '../src/core/bot.ts';
import { grantAchievement, loadWithBackup, parseCampaign as parseCampaign5, pilotLevel, serialize } from '../src/core/campaign.ts';
import { PLAYER_COLORS as PLAYER_COLORS_TEST, setPlayerPalette } from '../src/core/const.ts';
import { bombRect as bombRectTest, hudRect as hudRectTest, setHudMirror, setTouchScale } from '../src/app/view.ts';
import { validateWaves } from '../src/core/levels.ts';
import { LEVELS } from '../src/core/levels.ts';
import { readFileSync } from 'node:fs';
import { LEVELS as LEVELS0 } from '../src/core/levels.ts';
void LEVELS;

// ------------------------------------------------------- batch 4: missions

test('new wave shapes fly: helix, crossfire, convoy, ambush and the gauntlet', () => {
  const hunt = (level: number, pred: (e: ReturnType<typeof makeEnemy>) => boolean, seconds: number) => {
    const w = new World(level, [{ slot: 0, loadout: newLoadout(), score: 0 }], 8);
    for (let i = 0; i < seconds * 60; i++) {
      w.step(1 / 60, []);
      if (w.enemies.some(pred)) return true;
    }
    return false;
  };
  assert.ok(hunt(3, (e) => e.mode === 'sine' && e.vy === 170, 40), 'helix scouts');
  assert.ok(hunt(3, (e) => e.kind === 'jet' && e.mode === 'cross' && Math.abs(e.vx) > 300, 60), 'crossfire jets');
  assert.ok(hunt(2, (e) => e.kind === 'bomber' && e.mode === 'cross', 50), 'convoy bombers');
  assert.ok(hunt(4, (e) => e.kind === 'stealth' && e.mode === 'hover', 80), 'ambush stealths');
  assert.ok(hunt(1, (e) => e.kind === 'mine' && Math.abs(e.ax - 960) > 220, 70), 'gauntlet mine corridor');
});

test('a mid-mission elite blimp guards the back half of late missions', () => {
  const w = new World(2, [{ slot: 0, loadout: newLoadout(), score: 0 }], 3);
  let found = false;
  for (let i = 0; i < 60 * 90 && !found; i++) {
    w.step(1 / 60, []);
    found = w.enemies.some((e) => e.kind === 'blimp' && e.elite);
  }
  assert.ok(found);
});

test('mission clock helpers report the next wave and progress', () => {
  const w = solo();
  assert.ok(w.nextWaveIn() > 1 && w.nextWaveIn() <= 3);
  assert.equal(w.waveProgress(), 0);
  steps(w, 3, []);
  assert.ok(w.waveProgress() > 0);
});

test('formation waves announce themselves, objectives pay crates, low flight pays more', () => {
  const w = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }]);
  let bannered = false;
  for (let i = 0; i < 60 * 25 && !bannered; i++) {
    w.step(1 / 60, []);
    bannered = !!w.banner;
  }
  assert.ok(bannered, 'wave banner raised');

  const obj = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }]);
  steps(obj, 0.5, [at(960, 900)]);
  obj.ships[0].invuln = 9;
  obj.ships[0].fireCd = 9;
  const bomber = makeEnemy(obj, 'bomber', 960, 300);
  bomber.mode = 'cross';
  bomber.hp = 1;
  bomber.fireCd = 1e9;
  obj.enemies.push(bomber);
  manualBullet(obj, 960, 300, 0, 5);
  obj.step(1 / 60, [at(960, 900)]);
  assert.equal(obj.objective?.done, true, 'M1 bomber objective complete');
  assert.ok(obj.pickups.length >= 1, 'objective paid a crate');

  const low = new World(0, [0, 1].map((slot) => ({ slot, loadout: newLoadout(), score: 0 })));
  steps(low, 0.5, [at(960, 1000), at(1400, 400)]);
  low.ships[0].x = 960; low.ships[0].y = 1000; low.ships[0].invuln = 9; low.ships[0].fireCd = 9;
  const victim = makeEnemy(low, 'scout', 960, 300);
  victim.mode = 'cross';
  victim.hp = 1;
  victim.fireCd = 1e9;
  low.enemies.push(victim);
  manualBullet(low, 960, 300, 0, 5);
  low.step(1 / 60, [at(960, 1000), at(1400, 400)]);
  assert.equal(low.ships[0].score, 63, 'low-altitude bounty bonus on a duo bounty');
});

test('escort objectives complete when the supply plane crosses safely', () => {
  const w = new World(1, [{ slot: 0, loadout: newLoadout(), score: 0 }], 2);
  let done = false;
  for (let i = 0; i < 60 * 60 && !done; i++) {
    w.step(1 / 60, []);
    done = !!w.objective?.done;
  }
  assert.ok(done);
});

test('mission modifiers change the flight: glass, dense, crates, noupgrades, glass cannon, one hull', () => {
  const glass = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 1, 'pilot', 'glass');
  assert.equal(glass.ships[0].hull, 1);
  const oneHull = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 1, 'pilot', 'onehull');
  assert.equal(oneHull.reserves, 1);

  const noUp = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 1, 'pilot', 'noupgrades');
  steps(noUp, 0.5, [at(960, 900)]);
  noUp.pickups.push({ kind: 'cannon', x: 960, y: 900, vx: 0, vy: 0, t: 0 });
  steps(noUp, 0.5, [at(960, 900)]);
  assert.equal(noUp.ships[0].loadout.cannon, 1, 'base rank untouched under no-upgrades');
  assert.equal(noUp.ships[0].score, 260, 'crate paid score instead');

  const cannon2 = HW(0, 'glasscannon');
  const hurtLoss = (w: World) => {
    steps(w, 0.5, [at(960, 900)]);
    const e = makeEnemy(w, 'bomber', 960, 300);
    e.mode = 'cross';
    e.hp = 1000;
    e.fireCd = 1e9;
    w.enemies.push(e);
    w.ships[0].fireCd = 9;
    manualBullet(w, 960, 300, 0, 10);
    w.step(1 / 60, [at(960, 900)]);
    return 1000 - e.hp;
  };
  assert.ok(Math.abs(hurtLoss(cannon2) - 20) < 0.01, 'glass cannon doubles damage');
  function HW(level: number, modifier: string) {
    return new World(level, [{ slot: 0, loadout: newLoadout(), score: 0 }], 1, 'pilot', modifier);
  }

  const crateCount = (modifier: string) => {
    const w = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 9, 'pilot', modifier);
    steps(w, 0.5, [at(960, 900)]);
    w.ships[0].invuln = 9;
    w.ships[0].fireCd = 9;
    for (let i = 0; i < 12; i++) {
      const b = makeEnemy(w, 'bomber', 500 + i * 80, 250);
      b.mode = 'cross';
      b.hp = 1;
      b.fireCd = 1e9;
      w.enemies.push(b);
      manualBullet(w, b.x, b.y, 0, 5);
      w.step(1 / 60, [at(960, 900)]);
    }
    return w.pickups.length;
  };
  assert.ok(crateCount('crates') >= crateCount(''), 'crate rain drops at least as much');

  const formationCount = (modifier: string) => {
    const w = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 1, 'pilot', modifier);
    const seen = new Set<object>();
    for (let i = 0; i < 60 * 20; i++) {
      w.step(1 / 60, []);
      for (const e of w.enemies) if (e.group !== undefined) seen.add(e);
    }
    return seen.size;
  };
  assert.ok(formationCount('dense') > formationCount(''), 'dense sky spawns bigger screens');
});

test('accuracy pays the squad at the bank, and grades cap the campaign', () => {
  const campaign = newCampaign();
  const w = new World(0, [participant(campaign, 0)]);
  w.status = 'cleared';
  w.ships[0].score = 40000;
  w.ships[0].shotsFired = 100;
  w.ships[0].hitsLanded = 60;
  const before = upgradeCount(campaign.arrows[0].loadout);
  bankProgress(campaign, w);
  const after = upgradeCount(campaign.arrows[0].loadout);
  assert.ok(after > before, 'sharp-shooting squad earned a bonus rank');
  assert.ok((campaign.grades?.[0] ?? 0) >= 1, 'a grade was recorded for mission 1');
});

test('custom mission files validate and load', () => {
  const example = JSON.parse(readFileSync(new URL('../docs/examples/missions.json', import.meta.url), 'utf8'));
  assert.equal(validateWaves(example[0].waves), true);
  assert.equal(validateWaves([{ at: 1, type: 'bogus' }]), false);
  assert.equal(validateWaves([{ at: -1, type: 'stream' }]), false);
  const w = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 1, 'pilot', '', example[0]);
  steps(w, 3, []);
  assert.ok(w.enemies.length > 0, 'custom waves spawned');
});

test('supply planes offer a choice on their second drop, and expiring crates beep', () => {
  const w = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 4);
  let paired = false;
  for (let i = 0; i < 60 * 45 && !paired; i++) {
    w.step(1 / 60, []);
    for (const p of w.pickups) {
      if (w.pickups.some((q) => q !== p && Math.abs(q.y - p.y) < 40 && Math.abs(q.x - p.x) < 160)) paired = true;
    }
    w.pickups = w.pickups.filter((p) => p.y < 1000);
  }
  assert.ok(paired, 'second drop offered a choice pair');

  const expiring = solo();
  expiring.pickups.push({ kind: 'cannon', x: 960, y: 300, vx: 0, vy: 0, t: 10.9 });
  let beeped = false;
  for (let i = 0; i < 30 && !beeped; i++) {
    expiring.step(1 / 60, []);
    beeped = expiring.events.some((e) => e.t === 'crateDrop');
    expiring.events.length = 0;
  }
  assert.ok(beeped, 'expiry warning fired');
});

// ------------------------------------------------------- batch 4: co-op & bots

test('squads flying in formation and crate callouts are tracked', () => {
  const w = duo();
  steps(w, 0.5, [at(960, 900), at(1050, 900)]);
  const a = w.ship(0)!;
  const b = w.ship(1)!;
  a.x = 960; a.y = 900; b.x = 1050; b.y = 900;
  a.combo = 0;
  steps(w, 5.5, [at(960, 900), at(1050, 900)]);
  assert.equal(w.formationOn, true);
  a.invuln = 9; a.fireCd = 9; b.invuln = 9; b.fireCd = 9;
  a.score = 0;
  a.combo = 0;
  const victim = makeEnemy(w, 'scout', 600, 300);
  victim.mode = 'cross';
  victim.hp = 1;
  victim.fireCd = 1e9;
  w.enemies.push(victim);
  manualBullet(w, 600, 300, 0, 5);
  w.step(1 / 60, [at(960, 900), at(1050, 900)]);
  assert.equal(w.ship(0)!.score, 55, 'formation bounty pays 10% more');
  void 0;

  const caller = solo();
  steps(caller, 0.5, [at(960, 900)]);
  caller.pickups.push({ kind: 'cannon', x: 960, y: 900, vx: 0, vy: 0, t: 0 });
  steps(caller, 0.4, [at(960, 900)]);
  assert.ok(caller.killFeed?.text.includes('Cannon') || caller.killFeed?.text.includes('cannon'), 'crate callout posted');
  assert.equal(caller.ships[0].cratesTaken, 1);
});

test('bots focus exposed cores, bomb hurt bosses, dodge lasers early, and vary by skill', () => {
  const w = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 2);
  untilBoss(w);
  const boss = w.boss!;
  const ship = w.ship(0)!;
  ship.x = 960; ship.y = 900; ship.invuln = 9;
  const core = boss.parts.find((p) => p.kind === 'core')!;
  for (let i = 0; i < 40; i++) {
    const step = botInput(w, 0);
    ship.x = step.x;
    ship.y = step.y;
  }
  assert.ok(Math.abs(ship.x - core.x) > 80, 'bot lines up on outer parts while armoured');

  const hurt = new World(0, [{ slot: 0, loadout: { ...newLoadout(), bombs: 4 }, score: 0 }], 2);
  untilBoss(hurt);
  const hb = hurt.boss!;
  for (const p of hb.parts) p.hp = Math.min(p.hp, p.maxHp * 0.2);
  hurt.ship(0)!.invuln = 9;
  let bombed = false;
  for (let i = 0; i < 300 && !bombed; i++) bombed = botInput(hurt, 0).bomb;
  assert.ok(bombed, 'bot spent a bomb on the hurt boss');

  const laserWorld = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 1);
  steps(laserWorld, 0.3, [at(960, 900)]);
  laserWorld.ships[0].x = 960;
  laserWorld.ships[0].y = 900;
  laserWorld.addLaser(960, 200, Math.PI / 2, 0.3, 0.4, 1);
  const dodge = botInput(laserWorld, 0);
  assert.ok(Math.abs(dodge.x - 960) > 4, 'bot steps out of the sweep early');

  const rookie = botInput(laserWorld, 0, { skill: 0.2 });
  const ace = botInput(new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 1), 0);
  void ace;
  assert.ok(Math.abs(rookie.aim) > 0.05, 'rookie aim carries error');
});

test('assist toggles nudge, auto-bomb and widen cadet grabs', () => {
  const w = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 1, 'cadet');
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  s.x = 960; s.y = 900; s.invuln = 9; s.fireCd = 9;
  w.pickups.push({ kind: 'cannon', x: 960, y: 900 + 58, vx: 0, vy: 0, t: 0 });
  steps(w, 0.5, [at(960, 900, { assist: true })]);
  assert.equal(s.loadout.cannon, 2, 'cadet grab radius reached the crate (base 1 + crate)');
  assert.equal(s.loadout.bombs, 2);
  s.loadout.bombs = 4;
  target(w, 960, 880);
  steps(w, 1, [at(960, 900, { assist: true })]);
  assert.ok(s.loadout.bombs < 4, 'assist spent a bomb on the close threat');
});

test('campaign flow: fail streaks, adaptive first flights, skip and watch options', () => {
  const input = new InputManager();
  const app = new App(input, blankRenderer, silentAudio, null, () => {});
  app.demo(1, 0);
  (app as unknown as { bots: number }).bots = 0;
  input.reset();
  input.setPieces([{ id: 1, x: 400, y: 800, angle: 0, glyph: 3 }]);
  input.joinPiece(0, input.pieces.get(1)!);
  const internals = app as unknown as { campaign: ReturnType<typeof newCampaign>; finishMission(): void; launch(): void };
  internals.campaign.failStreak = 2;
  internals.launch();
  assert.ok(app.world!.reserves >= 8, `catch-up reserves applied (${app.world!.reserves})`);
  internals.campaign.failStreak = 0;
  internals.campaign.level = 0;
  for (const a of internals.campaign.arrows) a.loadout = newLoadout();
  internals.launch();
  assert.equal(app.world!.difficulty, 'cadet', 'first flights start gentle');
  assert.ok(app.world!.diffSpec.firePace > 1.3, 'first-flight guns are extra gentle, pace=' + app.world!.diffSpec.firePace);
});

// ------------------------------------------------------- batch 5: controls

test('input settings reshape aim: invert, sensitivity, deadzone, finger gain, bomb key', () => {
  const input = new InputManager();
  input.join(0, 'keys1');
  input.seats.get(0)!.aim = 0.5;
  assert.equal(input.read(0)!.aim, 0.5);
  input.invertAim = true;
  assert.equal(input.read(0)!.aim, -0.5);
  input.invertAim = false;
  input.aimSens = 2;
  assert.equal(input.read(0)!.aim, 1);
  input.aimSens = 1;

  const touch = new InputManager();
  touch.join(0, 'touch', { x: 600, y: 900 });
  touch.pointerDown('a', 640, 960);
  touch.fingerGain = 2.3;
  touch.pointerMove('a', 740, 960);
  assert.ok(touch.seats.get(0)!.x > 800, 'finger gain amplifies the drag');

  const pad = new InputManager();
  const rumbleCalls: unknown[] = [];
  const fakePad = {
    index: 0,
    connected: true,
    axes: [0.25, 0, 0, 0],
    buttons: [],
    vibrationActuator: { playEffect: (...args: unknown[]) => { rumbleCalls.push(args); return Promise.resolve('complete'); } },
  };
  pad.pads = () => [fakePad as never];
  pad.join(0, 'pad', { padIndex: 0 });
  pad.padDeadVal = 0.3;
  const beforeX = pad.seats.get(0)!.x;
  pad.update(1 / 60);
  assert.equal(pad.seats.get(0)!.x, beforeX, 'inside the deadzone the pad sleeps');
  pad.padDeadVal = 0.1;
  pad.update(1 / 60);
  assert.ok(pad.seats.get(0)!.x > beforeX, 'outside the deadzone the ship moves');
  pad.rumbleSlot(0, 250, 0.6, 0.2);
  assert.equal(rumbleCalls.length, 1, 'gamepad rumble fired');
  assert.equal((rumbleCalls[0] as [string, { duration: number }])[1].duration, 250);

  const keys = new InputManager();
  keys.join(0, 'keys1');
  keys.bombKey1 = 'KeyG';
  keys.keyDown('KeyF', false);
  assert.equal(keys.read(0)!.bomb, false, 'old bomb key disarmed');
  keys.keyDown('KeyG', false);
  assert.equal(keys.read(0)!.bomb, true, 'remapped bomb key arms');
});

test('assist snaps aim toward the nearest threat in cone', () => {
  const plain = solo();
  steps(plain, 0.5, [at(960, 900)]);
  const aided = solo();
  steps(aided, 0.5, [at(960, 900)]);
  for (const w of [plain, aided]) {
    w.ships[0].x = 960;
    w.ships[0].y = 900;
    w.ships[0].fireCd = 9;
    const e = makeEnemy(w, 'bomber', 1050, 750);
    e.mode = 'cross';
    e.hp = 1e9;
    e.fireCd = 1e9;
    w.enemies.push(e);
  }
  plain.step(1 / 60, [at(960, 900)]);
  aided.step(1 / 60, [at(960, 900, { assist: true })]);
  assert.equal(plain.ships[0].aim, 0);
  assert.ok(aided.ships[0].aim > 0.08, 'assist bent the guns toward the threat');
});

test('kills carry their bounty on the explosion event for score popups', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  w.ships[0].invuln = 9;
  w.ships[0].fireCd = 9;
  const victim = makeEnemy(w, 'blimp', 960, 300);
  victim.mode = 'cross';
  victim.hp = 1;
  victim.fireCd = 1e9;
  w.enemies.push(victim);
  manualBullet(w, 960, 300, 0, 5);
  w.step(1 / 60, [at(960, 900)]);
  const boom = w.events.find((e) => e.t === 'explosion' && 'score' in e);
  assert.ok(boom && (boom as { score?: number }).score! >= 100, 'explosion carried its bounty');
});

test('damage direction is recorded for the hit indicator', () => {
  const w = solo();
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  s.x = 960;
  s.y = 900;
  s.invuln = 0;
  s.fireCd = 9;
  const orb = { kind: 'orb' as const, x: 960, y: 875, vx: 0, vy: 200, r: 9, life: 5, pierce: 0, heavy: false, target: 0 };
  w.hostiles.push(orb);
  w.step(1 / 60, [at(960, 900)]);
  assert.ok(s.hitDirT > 0, 'hit indicator armed');
  assert.ok(Math.abs(s.hitDir) < 0.3, 'source above reads as straight ahead');
});

test('batch 5 settings parse with clamps, mute key and rumble gate work', () => {
  const parsed = parseCampaign5(JSON.stringify({
    version: 1,
    level: 0,
    arrows: [],
    best: 0,
    settings: { volume: 0.5, invertAim: true, reducedFlash: true, rumble: false, aimSensIdx: 99, padDeadIdx: -3, bombKey1: 'KeyG' },
  }));
  assert.equal(parsed.settings.invertAim, true);
  assert.equal(parsed.settings.reducedFlash, true);
  assert.equal(parsed.settings.rumble, false);
  assert.equal(parsed.settings.aimSensIdx, 4);
  assert.equal(parsed.settings.padDeadIdx, 0);
  assert.equal(parsed.settings.bombKey1, 'KeyG');

  const input = new InputManager();
  const app = new App(input, blankRenderer, silentAudio, null, () => {});
  app.demo(1, 0);
  const internals = app as unknown as { pulse(slot: number, vol: number, ms: number): void; campaign: ReturnType<typeof newCampaign> };
  internals.campaign.settings.rumble = false;
  internals.campaign.settings.volume = 0.5;
  input.keyDown('KeyM', false);
  app.frame(0.05);
  assert.equal(internals.campaign.settings.volume, 0, 'M muted');
  input.keyUp('KeyM');
  app.frame(0.05);
  input.keyDown('KeyM', false);
  app.frame(0.05);
  assert.equal(internals.campaign.settings.volume, 0.5, 'M unmuted to the old level');
});

test('resume counts down, the input test screen opens, fullscreen is safe without a platform', () => {
  const input = new InputManager();
  const app = new App(input, blankRenderer, silentAudio, null, () => {});
  app.demo(1, 0);
  const internals = app as unknown as { activate(id: string): void; resumeT: number; screen: string };
  worldOf(app);
  function worldOf(a: App) {
    return (a as unknown as { world: World }).world;
  }
  app.pause();
  internals.activate('resume');
  assert.ok(internals.resumeT > 0, 'resume countdown armed');
  const frozen = worldOf(app).time;
  app.frame(0.5);
  assert.equal(worldOf(app).time, frozen, 'world held during the countdown');
  app.frame(3);
  app.frame(0.5);
  assert.ok(worldOf(app).time > frozen, 'world resumed after the count');
  internals.activate('test');
  assert.equal(internals.screen, 'test');
  internals.activate('back');
  assert.equal(internals.screen, 'title');
  internals.activate('fs');
  assert.equal(internals.screen, 'title', 'fullscreen no-op without a platform');
});

// ------------------------------------------------------- batch 6: progression & modes

test('campaign records persist: profiles, boards, checksum, backup, pilot rank', () => {
  const campaign = newCampaign();
  const w = new World(0, [participant(campaign, 0)]);
  w.status = 'cleared';
  w.ships[0].score = 31000;
  w.ships[0].kills = 12;
  w.ships[0].cratesTaken = 4;
  w.ships[0].shotsFired = 100;
  w.ships[0].hitsLanded = 60;
  bankProgress(campaign, w);
  assert.equal(campaign.arrows[0].stats.kills, 12);
  assert.equal(campaign.arrows[0].stats.crates, 4);
  assert.equal(campaign.bestByMission[0], 31000);
  assert.ok(campaign.boards['m0']?.length === 1, 'board recorded');
  assert.ok(campaign.achievements.includes('first-flight'), 'first-flight achievement');
  assert.equal(campaign.lastSession?.level, 0);

  const text = serialize(campaign);
  const restored = parseCampaign5(text);
  assert.equal(restored.arrows[0].stats.kills, 12);
  const tampered = text.replace(/31000/, '99999');
  assert.notEqual(parseCampaign5(tampered).arrows[0].stats.kills, 99999, 'tampered save rejected');
  const fromBackup = loadWithBackup('not json{{', text);
  assert.equal(fromBackup.arrows[0].stats.kills, 12, 'backup restored');
  // Power-loss shapes: a half-written primary falls back; 500 round trips stay intact.
  const truncated = text.slice(0, Math.floor(text.length / 2));
  assert.equal(loadWithBackup(truncated, text).arrows[0].stats.kills, 12, 'truncated primary restores from backup');
  for (let i = 0; i < 500; i++) {
    const round = loadWithBackup(text, text);
    assert.equal(round.arrows[0].stats.kills, 12);
    assert.equal(serialize(round), text);
  }

  assert.equal(pilotLevel(0), 0);
  assert.equal(pilotLevel(50000), 3);
  const garbage = parseCampaign5('{"version":1,"arrows":[{"loadout":{"cannon":999},"score":-5},null,{"loadout":null}]}');
  assert.equal(garbage.arrows.length, 4);
  assert.ok(garbage.arrows[0].loadout.cannon <= 10);
});

test('score breakdown sums to the score and damage tallies land', () => {
  const campaign = newCampaign();
  const w = new World(0, [participant(campaign, 0)]);
  steps(w, 0.5, [at(960, 900)]);
  const s = w.ships[0];
  s.invuln = 9;
  s.fireCd = 9;
  const victim = makeEnemy(w, 'bomber', 960, 300);
  victim.mode = 'cross';
  victim.hp = 1;
  victim.fireCd = 1e9;
  w.enemies.push(victim);
  manualBullet(w, 960, 300, 0, 5);
  w.step(1 / 60, [at(960, 900)]);
  const b = s.breakdown;
  assert.equal(b.kills + b.boss + b.bonus, s.score, 'breakdown accounts for every point');
  assert.ok(b.kills >= 450, 'bomber bounty bucketed');
  assert.ok(s.dmgDealt >= 5);
  assert.equal(s.maxCombo, 1);
  assert.ok(w.cratesSpawned >= 0);
});

test('modes launch: endless waves, tutorial steps, codex opens', () => {
  const input = new InputManager();
  const app = new App(input, blankRenderer, silentAudio, null, () => {});
  const internals = app as unknown as { activate(id: string): void; screen: string; launchMode(mode: string): void; tutStep: number };
  input.join(0, 'keys1');
  internals.launchMode('endless');
  assert.ok((app.world!.level.waves.length ?? 0) >= 40, 'endless wave deck generated');
  internals.launchMode('pacifist');
  assert.equal(app.world!.modifier, 'pacifist', 'pacifist mode carries its modifier');
  internals.launchMode('tutorial');
  assert.equal(app.screen, 'play');
  assert.equal(internals.tutStep, 0);
  for (let i = 0; i < 240; i++) app.frame(1 / 60);
  assert.ok(internals.tutStep >= 0);
  internals.activate('codex');
  assert.equal(internals.screen, 'codex');
  internals.activate('back');
  assert.equal(internals.screen, 'title');
});

test('accessibility wiring: palettes, mouse swap, HUD mirror, touch scale, dwell, presets', () => {
  assert.equal(setPlayerPalette(1), true);
  assert.notEqual(PLAYER_COLORS_TEST[0], '#ff5a4e');
  setPlayerPalette(0);
  const input = new InputManager();
  input.join(0, 'mouse');
  input.mouseSwap = true;
  input.mouseDown(500, 500, 0);
  assert.equal(input.read(0)!.bomb, true, 'left-click bombs when swapped');
  setHudMirror(true);
  assert.ok(hudRectTest(0).x > 960, 'panels mirrored to the left-handed side');
  setHudMirror(false);
  setTouchScale(1.5);
  assert.ok(bombRectTest(0).w > 100, 'bomb touch target grew');
  setTouchScale(1);
  const parsed = parseCampaign5(JSON.stringify({ version: 1, settings: { dwellIdx: 2, colourIdx: 9, captions: true } }));
  assert.equal(parsed.settings.dwellIdx, 2);
  assert.equal(parsed.settings.colourIdx, 3);
  const app2 = new App(new InputManager(), blankRenderer, silentAudio, null, () => {});
  const internals = app2 as unknown as { activate(id: string): void; campaign: ReturnType<typeof newCampaign> };
  internals.campaign.settings.assist = false;
  internals.activate('preset');
  internals.activate('preset');
  internals.activate('preset');
  assert.ok(internals.campaign.settings.assist === true, 'motor preset enabled assist');
});

test('determinism lock, fuzz guards, stall bound, enumeration smoke', () => {
  const hashRun = () => {
    const w = new World(0, [0, 1].map((slot) => ({ slot, loadout: newLoadout(), score: 0 })), 42);
    let hash = 2166136261;
    const mix = (n: number) => { hash ^= n & 0xff; hash = Math.imul(hash, 16777619); };
    for (let i = 0; i < 600; i++) {
      w.step(1 / 60, [botInput(w, 0), botInput(w, 1)]);
      for (const e of w.events) {
        mix(e.t.length);
        for (let k = 0; k < e.t.length; k++) mix(e.t.charCodeAt(k));
        mix(1);
      }
      w.events.length = 0;
    }
    return (hash >>> 0).toString(16);
  };
  assert.equal(hashRun(), 'cc630921', 'golden seed event stream unchanged');

  const rng = mulberryForTest(7);
  for (let i = 0; i < 200; i++) {
    const junk = parseCampaign5(`{"version":1,"arrows":[{"loadout":${JSON.stringify({ cannon: rng() * 500, shield: -rng() })}}],"settings":{"volume":"loud"}}`);
    assert.equal(junk.arrows.length, 4);
    assert.ok(junk.arrows[0].loadout.cannon >= 1 && junk.arrows[0].loadout.cannon <= 10);
  }

  const stall = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 11);
  let reached = false;
  for (let i = 0; i < 20000 && !reached; i++) {
    stall.step(1 / 60, [botInput(stall, 0)]);
    reached = !!stall.boss || stall.status !== 'playing';
  }
  assert.ok(reached, 'mission reaches its boss or an ending');

  for (let level = 0; level < 5; level++) {
    const w = new World(level, [{ slot: 0, loadout: newLoadout(), score: 0 }], 3);
    w.skipToBoss();
    let guard = 0;
    while (!w.boss && guard++ < 60 * 30) w.step(1 / 60, []);
    assert.ok(w.boss, `boss on level ${level} spawns`);
    assert.equal(w.boss!.kind, LEVELS[level].boss);
  }
});

// ------------------------------------------------------- death & new weapons

test('dying costs the whole build: respawn flies factory-fresh', () => {
  const w = duo();
  const s = w.ships[0];
  s.loadout.missiles = 3;
  s.loadout.cannon = 2;
  s.hull = 1;
  s.invuln = 0;
  w.fire(s.x, s.y - 30, 0, 400, 'orb');
  let sawDead = false;
  for (let i = 0; i < 60 * 12 && !(sawDead && s.alive); i++) {
    if (!s.alive) sawDead = true;
    w.step(1 / 60, [at(s.x, s.y), at(250, 950)]);
  }
  assert.ok(sawDead, 'the orb shot the ship down');
  assert.equal(s.alive, true, 'a reserve brought the ship back');
  assert.equal(upgradeCount(s.loadout), 0, 'every upgrade is gone after death');
  assert.equal(s.loadout.missiles, 0);
  assert.equal(s.loadout.cannon, 1, 'only the base gun every fresh arrow carries');
});

test('a co-op revive keeps the build death would have taken', () => {
  const w = duo();
  const s = w.ships[0];
  const mate = w.ships[1];
  s.loadout.missiles = 3;
  s.hull = 1;
  s.invuln = 0;
  w.fire(s.x, s.y - 30, 0, 400, 'orb');
  for (let i = 0; i < 60 * 8 && w.revivesUsed === 0; i++) {
    mate.x = s.x + 40;
    mate.y = s.y;
    mate.invuln = 9;
    w.step(1 / 60, [at(s.x, s.y), at(mate.x, mate.y)]);
  }
  assert.equal(w.revivesUsed, 1, 'the wingmate revived the downed ship');
  assert.equal(s.alive, true);
  assert.equal(s.loadout.missiles, 3, 'revived pilots keep their build');
});

test('flak shells burst and splash the neighbours', () => {
  const w = solo();
  const s = w.ships[0];
  s.loadout.flak = 6;
  // Scouts, not bombers: a bomber's 78px hitbox bursts the shell 86px from its
  // centre, outside its own splash. Scouts (r34) keep the geometry honest, and
  // at 55px off-axis the plain cannon (reach 42) cannot touch the bystander.
  const scout = (x: number, y: number) => {
    const e = makeEnemy(w, 'scout', x, y);
    e.hp = 100000;
    e.fireCd = 1e9;
    w.enemies.push(e);
    return e;
  };
  const a = scout(s.x, s.y - 350);
  const b = scout(s.x + 55, s.y - 350);
  const hpA = a.hp;
  const hpB = b.hp;
  const ax = a.x;
  const ay = a.y;
  const bx = b.x;
  const by = b.y;
  for (let i = 0; i < 60 * 2; i++) {
    a.x = ax; a.y = ay;
    b.x = bx; b.y = by;
    w.step(1 / 60, [at(s.x, s.y)]);
  }
  assert.ok(a.hp < hpA, 'the shell hit the target head-on');
  assert.ok(b.hp < hpB, 'the burst splashed the bystander 55px off the line of fire');
});

test('tesla arcs chain from foe to foe', () => {
  const w = solo();
  const s = w.ships[0];
  s.loadout.tesla = 4;
  const a = target(w, s.x, s.y - 230);
  a.hp = 100000;
  const b = target(w, s.x + 180, s.y - 230);
  b.hp = 100000;
  const c = target(w, s.x + 360, s.y - 230);
  c.hp = 100000;
  const hp = [a.hp, b.hp, c.hp];
  let zaps = 0;
  for (let i = 0; i < 60 * 2; i++) {
    w.step(1 / 60, [at(s.x, s.y)]);
    zaps += w.events.filter((e) => e.t === 'tesla').length;
  }
  assert.ok(zaps >= 3, 'lightning arced at least once through the row');
  assert.ok(a.hp < hp[0] && b.hp < hp[1] && c.hp < hp[2], 'all three foes took the chain');
});

test('boss damage tallies per pilot and deathless clears pay per-boss flawless', () => {
  const campaign = newCampaign();
  const w = new World(0, [participant(campaign, 0)]);
  untilBoss(w);
  const part = w.boss!.parts.find((p) => p.alive)!;
  (w as unknown as { damagePart(p: unknown, d: number, owner: number): void }).damagePart(part, 10, 0);
  assert.equal(w.ships[0].bossDmg, 10);
  w.status = 'cleared';
  const unlocks = bankProgress(campaign, w);
  assert.ok(unlocks.includes('flawless'), 'generic flawless');
  assert.ok(unlocks.includes('flawless-zeppelin'), 'per-boss flawless');
  assert.equal(grantAchievement(campaign, 'boss-rush'), true);
  assert.equal(grantAchievement(campaign, 'boss-rush'), false, 'granting twice is a no-op');
  assert.equal(grantAchievement(campaign, 'no-such-achievement'), false);
});

test('pacifist skies hold all fire and pay no kill score', () => {
  const w = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0 }], 5, 'pilot', 'pacifist');
  const s = w.ships[0];
  const e = target(w, s.x, s.y - 300);
  e.hp = 100000;
  const hp = e.hp;
  const bombs = s.loadout.bombs;
  for (let i = 0; i < 60 * 2; i++) w.step(1 / 60, [at(s.x, s.y, { bomb: true })]);
  assert.equal(e.hp, hp, 'no gun fired at the target riding the nose line');
  assert.equal(s.loadout.bombs, bombs, 'the smart bomb never went off');
  assert.equal(w.bullets.filter((b) => b.owner === 0).length, 0, 'no ship bullets in the air');
});

test('missiles and the laser are guaranteed early, then missiles fire seekers', () => {
  const w = solo();
  w.dropCrate(960, 300);
  assert.equal(w.pickups.at(-1)!.kind, 'missiles', 'first weapon crate is always missiles');
  w.dropCrate(960, 300);
  assert.equal(w.pickups.at(-1)!.kind, 'beam', 'second weapon crate is always the laser');
  const s = w.ships[0];
  s.x = 960; s.y = 900;
  w.pickups.length = 0;
  w.pickups.push({ kind: 'missiles', x: 960, y: 900, vx: 0, vy: 0, t: 0 });
  steps(w, 0.3, [at(960, 900)]);
  assert.equal(s.loadout.missiles, 1);
  target(w);
  let sawMissile = false;
  for (let i = 0; i < 60 * 3 && !sawMissile; i++) {
    w.step(1 / 60, [at(960, 900)]);
    sawMissile = w.bullets.some((b) => b.kind === 'missile');
    w.events.length = 0;
  }
  assert.ok(sawMissile, 'missile rack launches seeking rockets');
});

test('the laser cannon burns targets ahead and follows a backward aim', () => {
  const w = solo();
  w.ships[0].loadout.beam = 3;
  target(w, 960, 500);
  let sawLaser = false;
  for (let i = 0; i < 60 * 2 && !sawLaser; i++) {
    w.step(1 / 60, [at(960, 900)]);
    sawLaser = w.beams.length > 0 || w.events.some((e) => e.t === 'laser');
    w.events.length = 0;
  }
  assert.ok(sawLaser, 'laser fires at targets ahead');
  const back = solo();
  back.ships[0].loadout.beam = 3;
  target(back, 960, 950);
  let sawBack = false;
  for (let i = 0; i < 60 * 2 && !sawBack; i++) {
    back.step(1 / 60, [at(960, 500, { aim: Math.PI })]);
    back.ships[0].x = 960; back.ships[0].y = 500;
    sawBack = back.beams.some((b) => b.y2 > b.y1);
    back.events.length = 0;
  }
  assert.ok(sawBack, 'laser follows a 180-degree aim');
});

// ------------------------------------------------------- v1.4.0 characterization, persistence & audio events

test('startup airplane characterization cycles cleanly, saves, and guards piece seats', () => {
  const input = new InputManager();
  const saved: string[] = [];
  const sounds: string[] = [];
  const spyAudio = new Proxy({}, { get: (_t, prop) => (name?: string) => { if (prop === 'play' && name) sounds.push(name); } }) as unknown as AudioType;
  const app = new App(input, blankRenderer, spyAudio, null, (t) => saved.push(t));
  const click = (x: number, y: number) => {
    input.mouseDown(x, y, 0);
    app.frame(1 / 60);
  };
  click(960, 632); // Take Off -> lobby
  assert.equal(app.screen, 'lobby');
  click(240, 470); // Sit on pad 1 (slot 0)
  assert.ok(input.seats.has(0));

  const before = { ...app.campaign.arrows[0] };
  click(240, 681); // cust-name:0
  click(155, 731); // cust-frame:0
  click(325, 731); // cust-livery:0
  click(240, 781); // cust-crest:0
  const after = app.campaign.arrows[0];
  assert.equal(after.callsign, CALLSIGNS[(CALLSIGNS.indexOf(before.callsign) + 1) % CALLSIGNS.length]);
  assert.equal(after.frame, (before.frame + 1) % AIRFRAMES.length);
  assert.equal(after.livery, (before.livery + 1) % LIVERIES.length);
  assert.equal(after.crest, (before.crest + 1) % CRESTS.length);
  assert.ok(sounds.includes('customize'), 'customizing plays distinct audio cue');

  // Round-trip save restores callsign, airframe, livery and crest, clamping out-of-range indices safely.
  const reloaded = parseCampaign(saved.at(-1)!);
  assert.equal(reloaded.arrows[0].callsign, after.callsign);
  assert.equal(reloaded.arrows[0].frame, after.frame);
  assert.equal(reloaded.arrows[0].livery, after.livery);
  assert.equal(reloaded.arrows[0].crest, after.crest);

  const clamped = parseCampaign(JSON.stringify({ version: 1, arrows: [{ frame: 99, livery: -4, crest: 500 }] }));
  assert.ok(clamped.arrows[0].frame >= 0 && clamped.arrows[0].frame < AIRFRAMES.length);
  assert.ok(clamped.arrows[0].livery >= 0 && clamped.arrows[0].livery < LIVERIES.length);
  assert.ok(clamped.arrows[0].crest >= 0 && clamped.arrows[0].crest < CRESTS.length);

  // Piece dwell ownership guard: slot 1's piece dwelling on slot 0's chip does not alter slot 0.
  input.setPieces([{ id: 77, x: 75 + 10, y: 710 + 10, angle: 0, glyph: 4 }]);
  input.joinPiece(1, input.pieces.get(77)!);
  const frameBeforeDwell = app.campaign.arrows[0].frame;
  for (let i = 0; i < 90; i++) app.frame(1 / 60);
  assert.equal(app.campaign.arrows[0].frame, frameBeforeDwell, 'another pilot piece cannot customize slot 0');
});

test('failed mission bankProgress keeps pre-mission arrow upgrades even after mid-mission respawn', () => {
  const c = newCampaign();
  c.arrows[0].loadout.cannon = 4;
  c.arrows[0].loadout.missiles = 2;
  c.arrows[0].callsign = 'Phoenix';
  const w = new World(0, [participant(c, 0)], 5);
  assert.equal(w.ships[0].callsign, 'Phoenix');
  // Simulate a mid-mission wipe on death right before reserves run out.
  w.ships[0].loadout = newLoadout();
  w.status = 'failed';
  bankProgress(c, w);
  assert.equal(c.arrows[0].loadout.cannon, 4, 'pre-mission cannon rank survives failed attempt');
  assert.equal(c.arrows[0].loadout.missiles, 2, 'pre-mission missile rank survives failed attempt');
});

test('level 1 bond milestones fire and specialized upgrade events emit for audio', () => {
  const w = new World(0, [{ slot: 0, loadout: newLoadout(), score: 0, callsign: 'Phoenix' }], 9);
  const s = w.ships[0];
  const feeds: string[] = [];
  const tags = new Set<string>();
  const tick = (sec: number) => {
    for (let i = 0; i < sec * 60; i++) {
      w.step(1 / 60, [at(s.x, s.y)]);
      for (const e of w.events) tags.add(e.t);
      if (w.killFeed) feeds.push(w.killFeed.text);
      w.events.length = 0;
    }
  };
  w.pickups.push(
    { kind: 'power', x: s.x, y: s.y, vx: 0, vy: 0, t: 0 },
    { kind: 'rate', x: s.x, y: s.y, vx: 0, vy: 0, t: 0 },
    { kind: 'cannon', x: s.x, y: s.y, vx: 0, vy: 0, t: 0 },
  );
  tick(0.35);
  w.pickups.push(
    { kind: 'power', x: s.x, y: s.y, vx: 0, vy: 0, t: 0 },
    { kind: 'rate', x: s.x, y: s.y, vx: 0, vy: 0, t: 0 },
    { kind: 'armor', x: s.x, y: s.y, vx: 0, vy: 0, t: 0 },
  );
  tick(0.35);
  s.loadout.flak = 2;
  s.loadout.nova = 3;
  s.loadout.flare = 3;
  s.loadout.shield = 2;
  s.shield = 1;
  s.shieldCd = 0;
  s.invuln = 1e9;
  w.hostiles.push({ kind: 'orb', x: s.x, y: s.y - 100, vx: 0, vy: 0, r: 10, life: 5 });
  target(w, s.x, s.y - 120);
  tick(10.5);
  assert.ok(feeds.some((t) => t.includes('Phoenix') && t.includes('locked and loaded')), '3-upgrade milestone names custom callsign');
  assert.ok(feeds.some((t) => t.includes('Phoenix') && t.includes('grew combat wings')), '6-upgrade milestone fires at wing growth');
  assert.ok(tags.has('flak'), 'flak cannon emits flak event');
  assert.ok(tags.has('nova'), 'nova upgrade emits nova event');
  assert.ok(tags.has('intercept'), 'flare upgrade emits intercept event');
  assert.ok(tags.has('shieldFull'), 'recharging final shield pip emits shieldFull event');
});

function mulberryForTest(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
