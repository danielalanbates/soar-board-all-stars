// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// A simple computer pilot. Tests use it to prove every level can be finished,
// and the preview build uses it to show the game in motion.
import { H, W } from './const.ts';
import { clamp } from './rng.ts';
import type { PilotInput } from './types.ts';
import { coreArmored } from './bosses.ts';
import { maxHull } from './upgrades.ts';
import type { World } from './world.ts';

export interface BotOpts {
  /** 0 rookie wobble to 1 ace precision. */
  skill?: number;
  /** Above 1 flies at danger; below 1 keeps a respectful distance. */
  aggression?: number;
}

export function botInput(world: World, slot: number, opts: BotOpts = {}): PilotInput {
  const skill = opts.skill ?? 1;
  const aggression = opts.aggression ?? 1;
  const s = world.ship(slot);
  if (!s) return { present: false, x: 0, y: 0, aim: 0, bomb: false };
  const lane = (W / (world.playerCount + 1)) * (world.ships.indexOf(s) + 1);
  let tx = lane;
  let ty = H - 200;

  // Line up under something to shoot.
  let best = Infinity;
  const look = (x: number, y: number) => {
    if (y < 0 || y > H - 280 || x < 0 || x > W) return;
    const d = Math.abs(x - s.x) + Math.abs(x - lane) * 0.4;
    if (d < best) {
      best = d;
      tx = x;
    }
  };
  if (world.boss && !world.boss.dying) {
    const core = world.boss.parts.find((p) => p.kind === 'core');
    if (core?.alive && !coreArmored(world.boss)) look(core.x, Math.min(core.y, H - 300));
    else for (const p of world.boss.parts) if (p.alive && p.kind !== 'core') look(p.x, Math.min(p.y, H - 300));
  }
  if (best === Infinity) for (const e of world.enemies) if (e.kind !== 'supply') look(e.x, e.y);

  // Go shopping when a crate is worth it.
  let crate = Infinity;
  for (const p of world.pickups) {
    if (p.kind === 'repair' && s.hull >= maxHull(s.loadout)) continue;
    if (p.y < 150) continue;
    const d = Math.hypot(p.x - s.x, p.y - s.y) + Math.abs(p.x - lane) * 0.3;
    if (d < crate && d < 1000) {
      crate = d;
      tx = p.x;
      ty = clamp(p.y, 400, H - 60);
    }
  }

  // Steer around incoming fire: score a ring of candidate spots and take the safest.
  const danger = (x: number, y: number): number => {
    let sum = 0;
    for (const h of world.hostiles) {
      for (const t of [0.08, 0.2, 0.34]) {
        const d = Math.hypot(h.x + h.vx * t - x, h.y + h.vy * t - y);
        const reach = h.kind === 'bomb' ? 140 : 70;
        if (d < reach) sum += (reach - d) * 3;
      }
    }
    for (const e of world.enemies) {
      if (e.kind === 'supply') continue;
      const d = Math.hypot(e.x - x, e.y + 60 - y);
      if (d < e.r + 110) sum += (e.r + 110 - d) * 2;
    }
    if (world.boss && !world.boss.dying) {
      for (const p of world.boss.parts) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (p.alive && d < p.r + 130) sum += (p.r + 130 - d) * 4;
      }
    }
    for (const l of world.lasers) {
      const a = l.angle + l.sweep * 0.55;
      const dx = x - l.x;
      const dy = y - l.y;
      const off = Math.abs(dx * Math.sin(a) - dy * Math.cos(a));
      if (off < 130) sum += (130 - off) * 3;
    }
    return sum / Math.max(0.3, aggression);
  };

  const reach = 17; // pixels per step, roughly a quick hand
  const dx = clamp(tx - s.x, -reach, reach);
  const dy = clamp(ty - s.y, -reach, reach);
  let bx = s.x + dx;
  let by = s.y + dy;
  let bs = danger(bx, by) * 10 + Math.hypot(tx - bx, ty - by) * 0.2;
  for (let i = 0; i < 12; i++) {
    for (const r of [reach, reach * 4]) {
      const a = (i / 12) * Math.PI * 2;
      const cx = clamp(s.x + Math.cos(a) * r, 60, W - 60);
      const cy = clamp(s.y + Math.sin(a) * r, 420, H - 60);
      const score = danger(cx, cy) * 10 + Math.hypot(tx - cx, ty - cy) * 0.2;
      if (score < bs) {
        bs = score;
        bx = s.x + clamp(cx - s.x, -reach, reach);
        by = s.y + clamp(cy - s.y, -reach, reach);
      }
    }
  }
  const panic = s.invuln <= 0 && s.shield === 0 && danger(s.x, s.y) > 100;
  // A hurt boss is worth a bomb: spend one when the fight is nearly won.
  const bossBomb =
    !!world.boss &&
    !!world.boss &&
    !world.boss.dying &&
    world.bossFraction < 0.5 &&
    s.loadout.bombs > 0 &&
    world.rng() < 0.01;
  const aimError = Math.sin(world.time * 2.7 + slot * 1.9) * (1 - skill) * 0.35;
  return { present: true, x: bx, y: by, aim: aimError, bomb: panic || bossBomb };
}
