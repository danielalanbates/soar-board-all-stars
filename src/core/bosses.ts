// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import { H, W } from './const.ts';
import { range } from './rng.ts';
import type { Boss, BossKind, BossPart, PartKind } from './types.ts';
import type { World } from './world.ts';

type PartSpec = [PartKind, number, number, number, number]; // kind, dx, dy, radius, hp

export const BOSSES: Record<BossKind, { name: string; y: number; sway: number; parts: PartSpec[] }> = {
  zeppelin: {
    name: 'IRON ZEPPELIN',
    y: 250,
    sway: 330,
    parts: [
      ['engine', -250, -30, 46, 110],
      ['engine', 250, -30, 46, 110],
      ['gun', -120, 78, 44, 130],
      ['gun', 120, 78, 44, 130],
      ['core', 0, 30, 84, 420],
    ],
  },
  colossus: {
    name: 'COLOSSUS',
    y: 300,
    sway: 420,
    parts: [
      ['engine', -360, -6, 40, 120],
      ['engine', -240, 8, 40, 120],
      ['engine', 240, 8, 40, 120],
      ['engine', 360, -6, 40, 120],
      ['gun', -120, 20, 40, 150],
      ['gun', 120, 20, 40, 150],
      ['bay', 0, -40, 52, 190],
      ['core', 0, 96, 66, 520],
    ],
  },
  carrier: {
    name: 'HIVE CARRIER',
    y: 230,
    sway: 260,
    parts: [
      ['bay', -270, 20, 62, 240],
      ['bay', 270, 20, 62, 240],
      ['gun', -390, -10, 40, 150],
      ['gun', -140, 80, 40, 150],
      ['gun', 140, 80, 40, 150],
      ['gun', 390, -10, 40, 150],
      ['core', 0, 10, 82, 700],
    ],
  },
  aces: {
    name: 'TWIN FANGS',
    y: 260,
    sway: 0,
    parts: [
      ['jet', -360, 0, 70, 1150],
      ['jet', 360, 0, 70, 1150],
    ],
  },
  leviathan: {
    name: 'LEVIATHAN',
    y: 265,
    sway: 220,
    parts: [
      ['gun', -440, 30, 42, 210],
      ['gun', -300, 80, 42, 210],
      ['gun', 300, 80, 42, 210],
      ['gun', 440, 30, 42, 210],
      ['pod', -210, -50, 52, 300],
      ['pod', 210, -50, 52, 300],
      ['engine', -90, -120, 46, 240],
      ['engine', 90, -120, 46, 240],
      ['core', 0, 62, 96, 1500],
    ],
  },
};

/** `power` is the average number of upgrades the squad carries, so a strong squad meets a tougher boss. */
export function makeBoss(kind: BossKind, players: number, level = 0, power = 0, hpScale = 1, variant = 0): Boss {
  const spec = BOSSES[kind];
  // Squadron power stops strengthening the boss past +50%.
  const scale = (1 + 0.62 * (players - 1)) * (1 + 0.1 * level) * Math.min(1.5, 1 + 0.035 * power) * hpScale;
  const parts: BossPart[] = spec.parts.map(([k, dx, dy, r, hp]) => ({
    kind: k,
    dx,
    dy,
    x: W / 2 + dx,
    y: -300 + dy,
    r,
    hp: hp * scale,
    maxHp: hp * scale,
    cd: 1 + Math.abs(dx) / 260,
    alive: true,
    flash: 0,
    heading: 0,
    disabledT: 0,
    lastHitBy: -1,
    lastHitAt: -99,
  }));
  return { kind, name: spec.name, x: W / 2, y: -320, t: 0, entering: true, dying: 0, cd: 4, cd2: 6, cd3: 9, spin: 0, parts, variant };
}

export const bossHealth = (b: Boss): number =>
  b.parts.reduce((s, p) => s + Math.max(0, p.hp), 0) / b.parts.reduce((s, p) => s + p.maxHp, 0);

/** The core is armoured while enough of the outer hardware still works. */
export function coreArmored(b: Boss): boolean {
  const outer = b.parts.filter((p) => p.kind !== 'core' && p.kind !== 'jet');
  if (!outer.length) return false;
  return outer.filter((p) => p.alive).length > outer.length / 2;
}

function ring(world: World, x: number, y: number, n: number, speed: number, offset: number): void {
  for (let i = 0; i < n; i++) world.fire(x, y, offset + (i / n) * Math.PI * 2, speed, 'orb');
  world.events.push({ t: 'enemyShot', x, y });
}

export function updateBoss(world: World, b: Boss, dt: number): void {
  const spec = BOSSES[b.kind];
  b.t += dt;
  for (const p of b.parts) p.flash = Math.max(0, p.flash - dt);

  if (b.entering) {
    b.y += 150 * dt;
    if (b.y >= spec.y) {
      b.y = spec.y;
      b.entering = false;
      b.t = 0;
    }
  } else if (spec.sway) {
    const engines = b.parts.filter((p) => p.kind === 'engine');
    const power = engines.length ? 0.45 + (0.55 * engines.filter((p) => p.alive).length) / engines.length : 1;
    b.x = W / 2 + Math.sin(b.t * 0.34 * power + (b.variant ? Math.PI : 0)) * spec.sway * power;
    b.y = spec.y + Math.sin(b.t * 0.8) * 22;
  }

  if (b.kind === 'aces') {
    updateAces(world, b, dt);
  } else {
    for (const p of b.parts) {
      p.x = b.x + p.dx;
      p.y = b.y + p.dy;
    }
  }
  if (b.entering) return;

  if (b.t > 150 && !b.enraged) {
    b.enraged = true;
    world.events.push({ t: 'bossPhase', x: b.x, y: b.y, phase: 3 });
  }
  const hurt = bossHealth(b) < 0.5;
  const enf = b.enraged ? 0.8 : 1;
  const speed = (340 + 22 * world.levelIndex) * (b.enraged ? 1.25 : 1);

  for (const p of b.parts) {
    if (!p.alive || p.kind === 'jet') continue;
    p.cd -= dt;
    if ((p.disabledT ?? 0) > 0) p.disabledT = (p.disabledT ?? 0) - dt;
    if (p.kind === 'gun') {
      const nearest = world.nearestShip(p.x, p.y);
      // Half the time the guns commit to the squad's top scorer instead.
      const target = nearest && p.cd <= 0 && world.rng() < 0.5 ? (world.topScorer() ?? nearest) : nearest;
      if (target) p.heading = Math.atan2(-(target.x - p.x), target.y - p.y);
      if (p.cd <= 0 && target) {
        const burst = b.kind === 'zeppelin' ? 1 : 0;
        for (let i = -burst; i <= burst; i++) world.aimed(p.x, p.y + 20, target, speed, 'tracer', i * 0.13);
        world.events.push({ t: 'enemyShot', x: p.x, y: p.y });
        p.cd = range(world.rng, 1.5, 2.5) * (hurt ? 0.75 : 1) * enf;
      }
    } else if (p.kind === 'bay' && p.cd <= 0 && !(p.disabledT && p.disabledT > 0)) {
      if (b.kind === 'carrier') {
        // A sky already crowded with craft waits for room.
        if (world.enemies.length <= 24) for (let i = 0; i < 4; i++) world.launchDrone(p.x, p.y + 20, i);
        world.events.push({ t: 'launch', x: p.x, y: p.y });
        p.cd = (hurt ? 4 : 5.5) * enf;
      } else {
        for (let i = -2; i <= 2; i++) world.dropBomb(p.x + i * 90, p.y + 50 + Math.abs(i) * 10);
        p.cd = (hurt ? 2.8 : 3.8) * enf;
      }
    } else if (p.kind === 'pod' && p.cd <= 0) {
      world.launchMissile(p.x, p.y + 40);
      world.launchMissile(p.x + (p.dx < 0 ? -40 : 40), p.y + 20);
      p.cd = (hurt ? 4.2 : 5.8) * enf;
    }
  }

  const core = b.parts.find((p) => p.kind === 'core');
  if (!core || !core.alive) return;
  b.cd -= dt;
  b.cd2 -= dt;
  b.cd3 -= dt;

  if (b.kind === 'zeppelin') {
    if (b.cd <= 0) {
      ring(world, core.x, core.y + 40, b.variant ? (hurt ? 22 : 16) : (hurt ? 20 : 14), speed * 0.62, b.t);
      b.cd = (hurt ? 3.8 : 5) * enf;
    }
    if (b.cd2 <= 0) {
      const scouts = Math.min(3, world.playerCount);
      for (let i = 0; i < scouts; i++) world.launchScout(i % 2 === 0 ? -60 : W + 60, 120 + i * 70);
      b.cd2 = 10;
    }
  } else if (b.kind === 'colossus') {
    if (b.cd <= 0) {
      for (let i = -4; i <= 4; i++) world.fire(core.x, core.y + 40, Math.PI / 2 + i * 0.19, speed * 0.75, 'orb');
      world.events.push({ t: 'enemyShot', x: core.x, y: core.y });
      b.cd = hurt ? 2.8 : 4.2;
    }
    if (b.cd2 <= 0 && hurt) {
      world.launchMissile(core.x - 200, core.y);
      world.launchMissile(core.x + 200, core.y);
      b.cd2 = 6;
    }
  } else if (b.kind === 'carrier') {
    if (b.cd <= 0) {
      const from = world.rng() < 0.5 ? -1 : 1;
      world.addLaser(core.x, core.y + 70, Math.PI / 2 + 0.75 * from, (-1.5 * from) / 2.2, 1.3, 2.2);
      b.cd = hurt ? 6.5 : 9;
    }
    if (b.cd2 <= 0) {
      ring(world, core.x, core.y + 30, hurt ? 22 : 16, speed * 0.55, b.t * 2);
      b.cd2 = hurt ? 4 : 5.6;
    }
  } else if (b.kind === 'leviathan') {
    const exposed = !coreArmored(b);
    if (b.cd <= 0) {
      b.spin += exposed ? -0.37 : 0.37;
      const arms = exposed ? 5 : 3;
      for (let i = 0; i < arms; i++) world.fire(core.x, core.y + 30, b.spin + (i * Math.PI * 2) / arms, speed * 0.55, 'orb');
      b.cd = exposed ? 0.2 : 0.34;
      // Short breaks between spiral volleys leave room to move.
      if (b.t % 7 > 4.5) b.cd = 2.6;
    }
    if (b.cd2 <= 0 && exposed && b.parts.some((p) => p.kind === 'pod' && p.alive)) {
      world.addLaser(core.x - 120, core.y + 60, Math.PI / 2 + 0.5, -0.32, 1.2, 1.8);
      world.addLaser(core.x + 120, core.y + 60, Math.PI / 2 - 0.5, 0.32, 1.2, 1.8);
      b.cd2 = 8;
    }
    if (b.cd3 <= 0) {
      if (world.enemies.length <= 24) for (let i = 0; i < 4; i++) world.launchDrone(core.x + (i - 1.5) * 110, core.y - 40, i);
      world.events.push({ t: 'launch', x: core.x, y: core.y });
      b.cd3 = exposed ? 9 : 12;
    }
  }
}

function updateAces(world: World, b: Boss, dt: number): void {
  const alive = b.parts.filter((p) => p.alive).length;
  const rage = alive === 1 ? 0.6 : 1;
  b.parts.forEach((p, i) => {
    const side = i === 0 ? -1 : 1;
    const px = p.x;
    const py = p.y;
    if (b.entering) {
      p.x = b.x + p.dx;
      p.y = b.y + p.dy;
    } else {
      const t = b.t * (alive === 1 ? 0.95 : 0.7);
      // While both fly, every eighteen seconds they cross-dive together.
      const together = alive === 2 && b.t % 18 > 15.5;
      const wantX = W / 2 + side * (together ? -380 : 380) + Math.sin(t + i * 2.4) * (together ? 200 : 420);
      // Every few seconds one of the pair swoops low.
      const cycle = (b.t + i * 4.5) % 9;
      const dive = cycle > 6.4 ? Math.sin(((cycle - 6.4) / 2.6) * Math.PI) * 430 : 0;
      const crossDive = together ? Math.sin(((b.t % 18) - 15.5) / 2.5 * Math.PI) * 430 : 0;
      const wantY = BOSSES.aces.y + Math.sin(t * 2 + i) * 90 + Math.max(dive, crossDive);
      p.x += (wantX - p.x) * Math.min(1, dt * 1.8);
      p.y += (wantY - p.y) * Math.min(1, dt * 2.4);
      if (cycle > 6.4 && cycle - dt <= 6.4) world.events.push({ t: 'jetPass', x: p.x, y: p.y });
    }
    const vx = p.x - px;
    const vy = p.y - py;
    p.heading = Math.max(-0.7, Math.min(0.7, Math.atan2(-vx, Math.abs(vy) + 3) * 0.6));
    if (!p.alive || b.entering) return;
    p.cd -= dt;
    if (p.cd <= 0 && p.y < H * 0.6) {
      const target = world.nearestShip(p.x, p.y);
      if (target) {
        if (Math.floor(b.t / 3 + i) % 2 === 0) {
          const spread = alive === 1 ? 3 : 2; // the survivor's rage widens the volley
          for (let k = -spread; k <= spread; k++) world.aimed(p.x, p.y + 40, target, 420, 'tracer', k * 0.16);
        } else {
          world.fire(p.x - 40, p.y + 20, Math.PI / 2, 180, 'rocket');
          world.fire(p.x + 40, p.y + 20, Math.PI / 2, 180, 'rocket');
          world.aimed(p.x, p.y + 40, target, 460, 'orb');
          world.events.push({ t: 'rocket', x: p.x, y: p.y });
        }
        world.events.push({ t: 'enemyShot', x: p.x, y: p.y });
      }
      p.cd = 1.5 * rage;
    }
  });
  // The pair never blots each other out: positional separation each frame.
  const [a, b2] = b.parts;
  if (a.alive && b2.alive) {
    const dx = b2.x - a.x;
    const dy = b2.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 200) {
      const push = ((200 - Math.max(dist, 1)) / 2) * (dist < 1 ? 1 : 1);
      const ux = dist < 1 ? 1 : dx / dist;
      const uy = dist < 1 ? 0 : dy / dist;
      a.x -= ux * push;
      a.y -= uy * push;
      b2.x += ux * push;
      b2.y += uy * push;
    }
  }
}
