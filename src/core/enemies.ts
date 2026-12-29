// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import { H, W } from './const.ts';
import { DIFFICULTIES } from './difficulty.ts';
import { clamp, range } from './rng.ts';
import type { Enemy, EnemyKind } from './types.ts';
import type { World } from './world.ts';

interface Spec {
  hp: number;
  r: number;
  score: number;
  /** 1 small, 2 medium, 3 large: drives explosion size and drops. */
  size: number;
  /** Chance of leaving an upgrade crate behind. */
  dropChance: number;
}

export const SPECS: Record<EnemyKind, Spec> = {
  scout: { hp: 3, r: 34, score: 50, size: 1, dropChance: 0 },
  fighter: { hp: 8, r: 40, score: 100, size: 1, dropChance: 0 },
  jet: { hp: 7, r: 38, score: 130, size: 1, dropChance: 0 },
  bomber: { hp: 75, r: 78, score: 600, size: 3, dropChance: 0.25 },
  blimp: { hp: 130, r: 88, score: 900, size: 3, dropChance: 0.35 },
  heli: { hp: 38, r: 50, score: 350, size: 2, dropChance: 0.05 },
  drone: { hp: 2, r: 24, score: 40, size: 1, dropChance: 0 },
  mine: { hp: 5, r: 34, score: 60, size: 2, dropChance: 0 },
  missile: { hp: 3, r: 22, score: 80, size: 1, dropChance: 0 },
  stealth: { hp: 24, r: 52, score: 280, size: 2, dropChance: 0.03 },
  supply: { hp: 1, r: 80, score: 0, size: 3, dropChance: 0 },
};

export function makeEnemy(world: World, kind: EnemyKind, x: number, y: number): Enemy {
  world.noteKind(kind);
  const spec = SPECS[kind];
  const toughness = spec.size >= 2 ? 1 + 0.45 * (world.playerCount - 1) : 1 + 0.12 * (world.playerCount - 1);
  const hp = spec.hp * toughness * (1 + 0.17 * world.levelIndex);
  const enemy: Enemy = {
    id: world.nextId++,
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    hp,
    maxHp: hp,
    r: spec.r,
    t: 0,
    mode: 'sine',
    path: [],
    dur: 4,
    ax: x,
    ay: y,
    fireCd: range(world.rng, 0.4, 1.8),
    shots: 0,
    timer: 0,
    heading: 0,
    flash: 0,
    seed: world.rng() * Math.PI * 2,
    dead: false,
    lastHitBy: -1,
    lastHitAt: -99,
    shield: 0,
  };
  // Rare variants ride along with ordinary spawns.
  if (kind === 'scout' && world.rng() < 0.01) enemy.golden = true;
  if (kind === 'fighter' && world.rng() < 0.1) enemy.phoenix = true;
  return enemy;
}

const bez = (a: number, b: number, c: number, d: number, t: number): number => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};

function moveOnPath(e: Enemy, k: number): void {
  const p = e.path;
  e.x = bez(p[0], p[2], p[4], p[6], k);
  e.y = bez(p[1], p[3], p[5], p[7], k);
}

/** Heading follows the direction of travel. */
function face(e: Enemy, px: number, py: number): void {
  const dx = e.x - px;
  const dy = e.y - py;
  if (dx * dx + dy * dy > 0.01) e.heading = Math.atan2(-dx, dy);
}

function tryFire(world: World, e: Enemy, dt: number): void {
  e.fireCd -= dt;
  if (e.fireCd > 0 || e.y < 20 || e.y > H * 0.62 || e.x < 20 || e.x > W - 20) return;
  // A sky already full of hostile fire waits instead of adding more.
  if (world.hostiles.length > 60 + 25 * world.playerCount) return;
  const nearest = world.nearestShip(e.x, e.y);
  if (!nearest) return;
  // Squads that play together sometimes draw fire together: a third of enemy
  // guns aim at the most hurt pilot instead of merely the closest.
  const target = world.rng() < 0.3 ? (world.lowestHullShip() ?? nearest) : nearest;
  const pace = Math.max(0.6, 1 - 0.07 * world.levelIndex) * DIFFICULTIES[world.difficulty].firePace * (1 + 0.05 * (world.playerCount - 1));
  const speed = 330 + 28 * world.levelIndex;
  switch (e.kind) {
    case 'fighter':
      world.aimed(e.x, e.y + 30, target, speed, 'tracer');
      e.fireCd = range(world.rng, 2.4, 3.8) * pace;
      break;
    case 'jet':
      world.aimed(e.x, e.y + 30, target, speed + 120, 'tracer');
      e.fireCd = range(world.rng, 2.6, 4) * pace;
      break;
    case 'bomber':
      world.dropBomb(e.x - 34, e.y + 30);
      world.dropBomb(e.x + 34, e.y + 30);
      world.aimed(e.x, e.y, target, speed * 0.8, 'orb');
      e.fireCd = 2.1 * pace;
      break;
    case 'blimp':
      for (let i = -2; i <= 2; i++) world.fire(e.x, e.y + 60, Math.PI / 2 + i * 0.28, speed * 0.7, 'orb');
      e.fireCd = 3 * pace;
      break;
    case 'heli':
      for (let i = -1; i <= 1; i++) world.aimed(e.x + i * 16, e.y + 26, target, speed, 'tracer', i * 0.09);
      e.fireCd = 2 * pace;
      break;
    case 'stealth':
      world.aimed(e.x - 30, e.y + 20, target, speed, 'orb');
      world.aimed(e.x + 30, e.y + 20, target, speed, 'orb');
      e.fireCd = 2.3 * pace;
      break;
    case 'scout':
      world.aimed(e.x, e.y + 20, target, speed * 0.7, 'orb');
      e.fireCd = range(world.rng, 3.4, 5.6) * pace;
      break;
    case 'drone': {
      // Fewer drones carry guns as the squad grows, so a swarm stays readable.
      const armedProb = Math.max(0.3, 0.6 - 0.05 * (world.playerCount - 1));
      if (e.seed > (1 - armedProb) * Math.PI * 2) {
        world.aimed(e.x, e.y + 16, target, speed * 0.65, 'orb');
        e.fireCd = range(world.rng, 3, 5) * pace;
        break;
      }
      e.fireCd = 30;
      return;
    }
    default:
      e.fireCd = 30;
      return;
  }
  e.shots++;
  world.events.push({ t: 'enemyShot', x: e.x, y: e.y });
}

export function updateEnemy(world: World, e: Enemy, dt: number): void {
  e.t += dt;
  e.flash = Math.max(0, e.flash - dt);
  const px = e.x;
  const py = e.y;

  // A bomber or blimp badly mauled breaks off and climbs away.
  if ((e.kind === 'bomber' || e.kind === 'blimp') && !e.retreated && e.mode !== 'leave' && e.hp > 0 && e.hp < e.maxHp * 0.25) {
    e.retreated = true;
    e.vy = -240;
    e.vx *= 0.3;
  }

  switch (e.mode) {
    case 'sine': {
      if (e.golden) e.vy = 420; // the golden scout makes a run for it
      // Scouts juke sideways when a player missile comes hunting.
      for (const b of world.bullets) {
        if (b.kind !== 'missile' || b.y < e.y) continue;
        if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 < 220 * 220) {
          e.ax = clamp(e.ax + (e.x < b.x ? -1 : 1) * 600 * dt, 100, W - 100);
          break;
        }
      }
      e.y += e.vy * dt;
      e.x = e.ax + Math.sin(e.t * 2.2 + e.seed) * 110;
      face(e, px, py);
      break;
    }
    case 'path': {
      const k = e.t / e.dur;
      if (k >= 1) {
        e.dead = true;
        return;
      }
      if (k >= 0) {
        moveOnPath(e, k);
        face(e, px, py);
      }
      break;
    }
    case 'formation': {
      const k = e.t / e.dur;
      if (k < 1) {
        if (k >= 0) {
          moveOnPath(e, k);
          face(e, px, py);
        }
      } else {
        e.x = e.ax + Math.sin(world.time * 0.9) * 46;
        e.y = e.ay + Math.sin(world.time * 2 + e.seed) * 8;
        e.heading *= 0.9;
        e.timer -= dt;
        if (e.timer <= 0) {
          const target = world.nearestShip(e.x, e.y);
          if (target && world.rng() < 0.55) {
            e.mode = 'dive';
            e.t = 0;
            e.dur = 3.1;
            const tx = target.x;
            e.path = [e.x, e.y, e.x + (e.x < tx ? -220 : 220), e.y + 260, tx, H + 60, tx + range(world.rng, -200, 200), H + 220];
          }
          e.timer = range(world.rng, 2.5, 9);
        }
        // Formations give up eventually so a level can never stall.
        if (e.t > e.dur + 22) {
          e.mode = 'leave';
          e.vy = 260;
        }
      }
      break;
    }
    case 'dive': {
      const k = e.t / e.dur;
      if (k >= 1) {
        // Loop back in from the top and rejoin the formation slot.
        e.mode = 'formation';
        e.t = 0;
        e.dur = 1.8;
        e.path = [e.ax, -80, e.ax, 20, e.ax, e.ay - 60, e.ax, e.ay];
        e.x = e.ax;
        e.y = -80;
        e.timer = range(world.rng, 3, 8);
        return;
      }
      moveOnPath(e, k);
      face(e, px, py);
      break;
    }
    case 'hover': {
      e.x += (e.ax - e.x) * Math.min(1, dt * 1.4) + Math.sin(e.t * 1.3 + e.seed) * 90 * dt;
      e.y += (e.ay - e.y) * Math.min(1, dt * 1.1);
      e.heading = Math.sin(e.t * 1.3 + e.seed) * 0.18;
      e.timer -= dt;
      if (e.timer <= 0) {
        e.ax = range(world.rng, 180, W - 180);
        e.ay = range(world.rng, 130, 420);
        e.timer = range(world.rng, 2, 4);
      }
      if (e.t > 24) {
        e.mode = 'leave';
        e.vy = -240;
      }
      break;
    }
    case 'cross': {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.heading = e.kind === 'supply' ? (e.vx > 0 ? -Math.PI / 2 : Math.PI / 2) : 0;
      if ((e.vx > 0 && e.x > W + 180) || (e.vx < 0 && e.x < -180) || e.y > H + 140 || e.y < -220) {
        if (e.kind === 'supply') world.supplyCrossed(Math.max(60, Math.min(W - 60, e.x)), e.y);
        e.dead = true;
      }
      break;
    }
    case 'drift': {
      // Arctic gusts shoulder drifting craft and mines sideways.
      e.ax += world.windGust() * dt * 0.5;
      e.y += e.vy * dt;
      e.x = e.ax + Math.sin(e.t * 0.8 + e.seed) * 40;
      break;
    }
    case 'home': {
      const target = world.nearestShip(e.x, e.y);
      const speed = 250 + 18 * world.levelIndex;
      if (target && e.t < 4.5) {
        const want = Math.atan2(target.y - e.y, target.x - e.x);
        const have = Math.atan2(e.vy, e.vx);
        let turn = want - have;
        while (turn > Math.PI) turn -= Math.PI * 2;
        while (turn < -Math.PI) turn += Math.PI * 2;
        const next = have + clamp(turn, -1.5 * dt, 1.5 * dt);
        e.vx = Math.cos(next) * speed;
        e.vy = Math.sin(next) * speed;
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      face(e, px, py);
      break;
    }
    case 'leave': {
      e.y += e.vy * dt;
      e.x += e.vx * dt;
      face(e, px, py);
      break;
    }
  }

  if (e.kind === 'supply') {
    e.timer -= dt;
    if (e.timer <= 0 && e.x > 160 && e.x < W - 160 && e.ax > 0) {
      e.shots++;
      if (e.shots === 2 || e.ax === 1) {
        // The second drop offers a choice: a repair beside a mystery upgrade.
        world.spawnPickup('repair', Math.max(60, e.x - 70), e.y + 30);
        world.dropCrate(e.x + 70, e.y + 30);
      } else {
        world.dropCrate(e.x, e.y + 30);
      }
      e.ax -= 1;
      e.timer = (W - 320) / Math.abs(e.vx) / (world.playerCount + 1);
    }
    return;
  }

  tryFire(world, e, dt);
  if (e.y > H + 260 || e.y < -420 || e.x < -360 || e.x > W + 360) {
    // Off the field for good (entry paths start outside the screen, so allow some margin).
    if (e.t > 1 && e.mode !== 'formation') e.dead = true;
  }
}
