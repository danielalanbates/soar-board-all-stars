// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Difficulty changes only the numbers: how fast enemies fire, boss hull,
// the reserve pool, hostile speed and the score a kill pays. Pilot (the
// default) is the designed experience and changes nothing.

export type Difficulty = 'cadet' | 'pilot' | 'ace';

/** Mission modifiers the squad can impose on itself. */
export const MODIFIERS = ['', 'dense', 'glass', 'crates', 'onehull', 'noupgrades', 'glasscannon', 'pacifist'] as const;
export type ModifierId = (typeof MODIFIERS)[number];
export const MODIFIER_LABELS: Record<ModifierId, string> = {
  '': 'Standard sky',
  dense: 'Dense sky',
  glass: 'Glass hulls',
  crates: 'Crate rain',
  onehull: 'One hull',
  noupgrades: 'No upgrades',
  glasscannon: 'Glass cannon',
  pacifist: 'Pacifist (no guns)',
};

export interface DifficultySpec {
  /** Enemy fire cooldowns are multiplied by this: above 1 shoots slower. */
  firePace: number;
  /** Boss part hull is multiplied by this. */
  bossHp: number;
  /** Extra ships in the shared reserve pool. */
  reservesBonus: number;
  hostileSpeed: number;
  /** Score paid for kills and boss work is multiplied by this. */
  scoreMult: number;
}

export const DIFFICULTIES: Record<Difficulty, DifficultySpec> = {
  cadet: { firePace: 1.3, bossHp: 0.8, reservesBonus: 3, hostileSpeed: 1, scoreMult: 1 },
  pilot: { firePace: 1, bossHp: 1, reservesBonus: 0, hostileSpeed: 1, scoreMult: 1 },
  ace: { firePace: 0.85, bossHp: 1.2, reservesBonus: 0, hostileSpeed: 1.15, scoreMult: 1.5 },
};

/** Accepts anything (such as an old save) and returns a known difficulty. */
export function sanitizeDifficulty(raw: unknown): Difficulty {
  return raw === 'cadet' || raw === 'ace' ? raw : 'pilot';
}

export const nextDifficulty = (d: Difficulty): Difficulty =>
  d === 'cadet' ? 'pilot' : d === 'pilot' ? 'ace' : 'cadet';
