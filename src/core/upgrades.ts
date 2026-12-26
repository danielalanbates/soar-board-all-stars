// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import type { Loadout, UpgradeKey } from './types.ts';
import type { Rng } from './rng.ts';

export const UPGRADES: Record<UpgradeKey, { name: string; blurb: string; min: number; max: number }> = {
  cannon: { name: 'Cannon', blurb: 'More barrels, wider fire', min: 1, max: 5 },
  rate: { name: 'Fire Rate', blurb: 'Guns cycle faster', min: 0, max: 4 },
  missiles: { name: 'Missiles', blurb: 'Seeking rockets, no ammo used', min: 0, max: 3 },
  shield: { name: 'Shield', blurb: 'Absorbs hits and recharges', min: 0, max: 3 },
  ammoCap: { name: 'Magazine', blurb: 'Carry more ammunition', min: 0, max: 3 },
  magnet: { name: 'Magnet', blurb: 'Crates drift to you sooner', min: 0, max: 3 },
  drones: { name: 'Wingman', blurb: 'An escort drone fires with you', min: 0, max: 2 },
  bombs: { name: 'Smart Bomb', blurb: 'Clears the sky once', min: 0, max: 5 },
};

export const UPGRADE_KEYS = Object.keys(UPGRADES) as UpgradeKey[];

export function newLoadout(): Loadout {
  return { cannon: 1, rate: 0, missiles: 0, shield: 0, ammoCap: 0, magnet: 0, drones: 0, bombs: 2 };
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

export const ammoMax = (l: Loadout): number => 260 + 100 * l.ammoCap;

/** Up to `n` different upgrades that are not yet maxed. */
export function offerUpgrades(l: Loadout, rng: Rng, n = 3): UpgradeKey[] {
  const pool = UPGRADE_KEYS.filter((k) => canUpgrade(l, k));
  const out: UpgradeKey[] = [];
  while (pool.length && out.length < n) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}
