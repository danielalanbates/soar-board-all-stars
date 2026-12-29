// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import { BASE_HULL } from './const.ts';
import type { Loadout, UpgradeKey } from './types.ts';
import type { Rng } from './rng.ts';

export const UPGRADES: Record<UpgradeKey, { name: string; blurb: string; min: number; max: number }> = {
  cannon: { name: 'Cannon', blurb: 'Another barrel, wider fire', min: 1, max: 10 },
  rate: { name: 'Fire Rate', blurb: 'Guns cycle faster', min: 0, max: 10 },
  power: { name: 'Power', blurb: 'Heavier rounds hit harder', min: 0, max: 10 },
  missiles: { name: 'Missiles', blurb: 'Seeking rockets under the wings', min: 0, max: 10 },
  shield: { name: 'Shield', blurb: 'Absorbs hits and recharges', min: 0, max: 10 },
  armor: { name: 'Armor', blurb: 'Plating that takes another hit', min: 0, max: 10 },
  magnet: { name: 'Magnet', blurb: 'Crates drift to you sooner', min: 0, max: 10 },
  drones: { name: 'Wingman', blurb: 'Escort drones fire with you', min: 0, max: 10 },
  bombs: { name: 'Smart Bomb', blurb: 'Clears the sky once', min: 0, max: 10 },
  pierce: { name: 'Piercing Rounds', blurb: 'Shots pass through the first ship they hit', min: 0, max: 10 },
  splash: { name: 'Splash Warheads', blurb: 'Hits burst and hurt nearby enemies', min: 0, max: 10 },
  thrusters: { name: 'Thrusters', blurb: 'Your ship answers the Piece faster', min: 0, max: 10 },
  reach: { name: 'Cargo Reach', blurb: 'Grab crates from further away', min: 0, max: 10 },
  regen: { name: 'Repair Rig', blurb: 'Mends a little hull over time', min: 0, max: 10 },
  nova: { name: 'Nova Reactor', blurb: 'Periodic pulse burns everything close', min: 0, max: 10 },
  beam: { name: 'Laser Cannon', blurb: 'A laser lance burns targets ahead', min: 0, max: 10 },
  tailgun: { name: 'Tail Gun', blurb: 'A turret guards the space behind you', min: 0, max: 10 },
  sidepods: { name: 'Side Pods', blurb: 'Pod cannons flank your wings', min: 0, max: 10 },
  lucky: { name: 'Lucky Charm', blurb: 'Wrecks cough up repair parts', min: 0, max: 10 },
  greed: { name: 'Greed', blurb: 'Every kill pays out more score', min: 0, max: 10 },
  scope: { name: 'Targeting Scope', blurb: 'Shots bend onto nearby targets', min: 0, max: 10 },
  flare: { name: 'Flares', blurb: 'Knocks down incoming fire close by', min: 0, max: 10 },
  bounty: { name: 'Bounty', blurb: 'Supply planes carry extra crates for the squad', min: 0, max: 10 },
  veteran: { name: 'Veteran', blurb: 'Arrive and respawn harder to hurt', min: 0, max: 10 },
  flak: { name: 'Flak Cannon', blurb: 'Bursting shells that splash the crowd', min: 0, max: 10 },
  tesla: { name: 'Tesla Arc', blurb: 'Lightning that hops between enemies', min: 0, max: 10 },
};

export const UPGRADE_KEYS = Object.keys(UPGRADES) as UpgradeKey[];

/** Barrel stations per cannon rank: 0 is the centre barrel, any other value mounts a mirrored pair. */
export const CANNON_PATTERNS: Record<number, number[]> = {
  1: [0],
  2: [16],
  3: [0, 20],
  4: [16, 30],
  5: [0, 18, 34],
  6: [0, 22, 38],
  7: [0, 16, 28, 42],
  8: [12, 24, 36, 48],
  9: [0, 14, 26, 38, 52],
  10: [12, 24, 36, 48, 60],
};

/** Damage of one barrel at each cannon rank, before the Power multiplier. */
export const CANNON_DAMAGE: Record<number, number> = {
  1: 2.2, 2: 1.8, 3: 2.0, 4: 1.7, 5: 1.6, 6: 2.1, 7: 1.5, 8: 1.7, 9: 1.4, 10: 1.6,
};

/** Wingman stations beside the ship, one pair per two Wingman ranks. */
export function droneOffsets(rank: number): [number, number][] {
  const all: [number, number][] = [[-92, 10], [92, 10], [-164, 28], [164, 28], [0, -88]];
  return all.slice(0, rank <= 0 ? 0 : Math.ceil(rank / 2));
}

export function newLoadout(): Loadout {
  return {
    cannon: 1, rate: 0, power: 0, missiles: 0, shield: 0, armor: 0, magnet: 0, drones: 0, bombs: 2,
    pierce: 0, splash: 0, thrusters: 0, reach: 0, regen: 0, nova: 0, beam: 0, tailgun: 0, sidepods: 0,
    lucky: 0, greed: 0, scope: 0, flare: 0, bounty: 0, veteran: 0, flak: 0, tesla: 0,
  };
}

/** Accepts anything (such as an old save) and returns a loadout inside the legal ranges. */
export function sanitizeLoadout(raw: unknown): Loadout {
  const out = newLoadout();
  const src = (raw ?? {}) as Record<string, unknown>;
  for (const key of UPGRADE_KEYS) {
    const v = src[key];
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[key] = Math.min(UPGRADES[key].max, Math.max(UPGRADES[key].min, Math.floor(v)));
    }
  }
  return out;
}

export const canUpgrade = (l: Loadout, k: UpgradeKey): boolean => l[k] < UPGRADES[k].max;

export function applyUpgrade(l: Loadout, k: UpgradeKey): boolean {
  if (!canUpgrade(l, k)) return false;
  l[k] += 1;
  return true;
}

export const maxHull = (l: Loadout): number => BASE_HULL + Math.ceil(l.armor / 2);

/** Upgrade steps earned above a new ship. Smart bombs are spent, so they do not count. */
export const upgradeCount = (l: Loadout): number =>
  UPGRADE_KEYS.reduce((n, k) => (k === 'bombs' ? n : n + l[k] - UPGRADES[k].min), 0);

/** Sustained damage per second a loadout promises, for the hangar card. */
export function shipDps(l: Loadout): number {
  const pattern = CANNON_PATTERNS[l.cannon] ?? [0];
  const barrels = pattern.reduce((n, o) => n + (o === 0 ? 1 : 2), 0) + (l.sidepods > 0 ? 2 : 0);
  const volley = barrels * (CANNON_DAMAGE[l.cannon] ?? 2) * (1 + 0.2 * l.power);
  const cannon = volley / (0.135 / (1 + 0.13 * l.rate));
  const missiles = l.missiles > 0 ? (l.missiles * (5 + 0.4 * l.missiles)) / 1.5 : 0;
  const drones = (droneOffsets(l.drones).length * 1.1) / 0.28;
  return Math.round(cannon + missiles + drones);
}

/** Up to `n` different upgrades that are not yet maxed. */
/** Half the time a pick leans toward the pilot's emptiest rack. */
export function offerUpgrades(l: Loadout, rng: Rng, n = 3): UpgradeKey[] {
  const pool = UPGRADE_KEYS.filter((k) => canUpgrade(l, k));
  const out: UpgradeKey[] = [];
  while (pool.length && out.length < n) {
    let candidates = pool;
    if (rng() < 0.5) {
      const minRank = Math.min(...pool.map((k) => l[k]));
      const low = pool.filter((k) => l[k] === minRank);
      if (low.length) candidates = low;
    }
    const pick = candidates[Math.floor(rng() * candidates.length)];
    pool.splice(pool.indexOf(pick), 1);
    out.push(pick);
  }
  return out;
}
