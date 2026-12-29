// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import type { LevelDef, Wave } from './types.ts';

export const LEVELS: LevelDef[] = [
  {
    name: 'Coastal Patrol',
    subtitle: 'Sweep the islands and bring down the Iron Zeppelin',
    theme: 'coast',
    boss: 'zeppelin',
    objective: { kind: 'bomber', count: 1 },
    parScore: 25000,
    parTime: 140,
    waves: [
      { at: 2, type: 'stream', kind: 'scout', count: 6, gap: 0.35, from: 'left' },
      { at: 7, type: 'stream', kind: 'scout', count: 6, gap: 0.35, from: 'right' },
      { at: 12, type: 'supply' },
      { at: 15, type: 'formation', kind: 'scout', cols: 6, rows: 2, y: 190 },
      { at: 26, type: 'column', kind: 'fighter', count: 6 },
      { at: 34, type: 'mines', count: 6 },
      { at: 40, type: 'supply' },
      { at: 43, type: 'formation', kind: 'fighter', cols: 5, rows: 1, y: 170 },
      { at: 52, type: 'heavy', kind: 'blimp', count: 1 },
      { at: 60, type: 'stream', kind: 'scout', count: 10, gap: 0.3, from: 'both' },
      { at: 68, type: 'supply' },
      { at: 72, type: 'rush', count: 2 },
      { at: 78, type: 'formation', kind: 'scout', cols: 8, rows: 2, y: 180 },
      { at: 92, type: 'supply' },
    ],
  },
  {
    name: 'Canyon Run',
    subtitle: 'Break through the desert line to the Colossus bomber',
    theme: 'canyon',
    boss: 'colossus',
    objective: { kind: 'escort', count: 1 },
    parScore: 35000,
    parTime: 150,
    waves: [
      { at: 2, type: 'stream', kind: 'fighter', count: 5, gap: 0.45, from: 'left' },
      { at: 7, type: 'stream', kind: 'fighter', count: 5, gap: 0.45, from: 'right' },
      { at: 13, type: 'supply' },
      { at: 16, type: 'rush', count: 4 },
      { at: 22, type: 'heavy', kind: 'bomber', count: 2 },
      { at: 34, type: 'formation', kind: 'fighter', cols: 6, rows: 2, y: 180 },
      { at: 40, type: 'supply' },
      { at: 48, type: 'mines', count: 9 },
      { at: 52, type: 'gauntlet', count: 10 },
      { at: 55, type: 'stream', kind: 'jet', count: 6, gap: 0.5, from: 'both' },
      { at: 63, type: 'heavy', kind: 'blimp', count: 2 },
      { at: 68, type: 'supply' },
      { at: 76, type: 'rush', count: 5 },
      { at: 82, type: 'formation', kind: 'scout', cols: 9, rows: 2, y: 170 },
      { at: 92, type: 'heavy', kind: 'bomber', count: 2 },
      { at: 97, type: 'supply' },
    ],
  },
  {
    name: 'Night Raid',
    subtitle: 'Cross the city and sink the Hive Carrier',
    theme: 'city',
    boss: 'carrier',
    objective: { kind: 'rush', count: 3 },
    parScore: 45000,
    parTime: 160,
    waves: [
      { at: 2, type: 'stream', kind: 'drone', count: 12, gap: 0.18, from: 'left' },
      { at: 6, type: 'stream', kind: 'drone', count: 12, gap: 0.18, from: 'right' },
      { at: 12, type: 'supply' },
      { at: 15, type: 'heavy', kind: 'heli', count: 2 },
      { at: 26, type: 'formation', kind: 'fighter', cols: 6, rows: 2, y: 180 },
      { at: 36, type: 'heavy', kind: 'stealth', count: 3 },
      { at: 40, type: 'supply' },
      { at: 44, type: 'convoy', count: 3 },
      { at: 47, type: 'missiles', count: 5 },
      { at: 54, type: 'heavy', kind: 'blimp', count: 2 },
      { at: 62, type: 'stream', kind: 'drone', count: 18, gap: 0.15, from: 'both' },
      { at: 68, type: 'supply' },
      { at: 72, type: 'heavy', kind: 'heli', count: 3 },
      { at: 84, type: 'rush', count: 5 },
      { at: 90, type: 'heavy', kind: 'stealth', count: 3 },
      { at: 96, type: 'supply' },
    ],
  },
  {
    name: 'Whiteout',
    subtitle: 'Survive the storm and outfly the Twin Fangs',
    theme: 'arctic',
    boss: 'aces',
    objective: { kind: 'bomber', count: 2 },
    parScore: 55000,
    parTime: 170,
    waves: [
      { at: 2, type: 'rush', count: 5 },
      { at: 8, type: 'stream', kind: 'jet', count: 8, gap: 0.35, from: 'both' },
      { at: 13, type: 'supply' },
      { at: 17, type: 'mines', count: 12 },
      { at: 21, type: 'helix', kind: 'scout', count: 10 },
      { at: 25, type: 'missiles', count: 6 },
      { at: 31, type: 'heavy', kind: 'bomber', count: 3 },
      { at: 36, type: 'crossfire', count: 6 },
      { at: 40, type: 'supply' },
      { at: 45, type: 'formation', kind: 'jet', cols: 6, rows: 1, y: 160 },
      { at: 55, type: 'heavy', kind: 'stealth', count: 4 },
      { at: 64, type: 'stream', kind: 'fighter', count: 10, gap: 0.3, from: 'top' },
      { at: 68, type: 'supply' },
      { at: 74, type: 'missiles', count: 8 },
      { at: 82, type: 'heavy', kind: 'heli', count: 3 },
      { at: 90, type: 'rush', count: 7 },
      { at: 95, type: 'supply' },
    ],
  },
  {
    name: 'Stratosphere',
    subtitle: 'One last climb. The Sky Fortress Leviathan waits',
    theme: 'strato',
    boss: 'leviathan',
    objective: { kind: 'rush', count: 4 },
    parScore: 65000,
    parTime: 190,
    waves: [
      { at: 2, type: 'formation', kind: 'jet', cols: 7, rows: 1, y: 160 },
      { at: 8, type: 'stream', kind: 'drone', count: 20, gap: 0.14, from: 'both' },
      { at: 13, type: 'supply' },
      { at: 17, type: 'heavy', kind: 'blimp', count: 3 },
      { at: 27, type: 'rush', count: 6 },
      { at: 33, type: 'missiles', count: 8 },
      { at: 40, type: 'supply' },
      { at: 44, type: 'heavy', kind: 'bomber', count: 3 },
      { at: 54, type: 'formation', kind: 'fighter', cols: 8, rows: 2, y: 170 },
      { at: 60, type: 'ambush', count: 4 },
      { at: 64, type: 'mines', count: 12 },
      { at: 68, type: 'supply' },
      { at: 72, type: 'heavy', kind: 'stealth', count: 4 },
      { at: 80, type: 'heavy', kind: 'heli', count: 4 },
      { at: 90, type: 'stream', kind: 'jet', count: 12, gap: 0.28, from: 'both' },
      { at: 96, type: 'supply' },
      { at: 100, type: 'missiles', count: 8 },
    ],
  },
];

/** A long seeded wave deck for Endless Patrol: variety on a 14-second cadence. */
export function generateEndlessWaves(seed: number, seconds = 1200): Wave[] {
  let a = seed >>> 0;
  const rnd = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)];
  const waves: Wave[] = [];
  for (let at = 2, i = 0; at < seconds; at += 14, i++) {
    if (i % 5 === 4) waves.push({ at, type: 'supply' });
    else if (i % 7 === 3) waves.push({ at, type: 'heavy', kind: pick(['bomber', 'blimp', 'heli'] as const), count: 1 + Math.floor(rnd() * 2) });
    else if (i % 3 === 2) waves.push({ at, type: 'formation', kind: pick(['scout', 'fighter', 'jet'] as const), cols: 5 + Math.floor(rnd() * 4), rows: 1 + Math.floor(rnd() * 2), y: 170 });
    else if (i % 4 === 1) waves.push({ at, type: pick(['rush', 'missiles', 'mines'] as const), count: 4 + Math.floor(rnd() * 5) } as Wave);
    else waves.push({ at, type: 'stream', kind: pick(['scout', 'fighter', 'jet', 'drone'] as const), count: 6 + Math.floor(rnd() * 6), gap: 0.3, from: pick(['left', 'right', 'both'] as const) });
  }
  return waves;
}

/** Date-seeded daily patrol waves (90 seconds of curated chaos). */
export function dailySeed(date = new Date()): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

export function generateRandomWaves(seed: number, seconds = 90): Wave[] {
  return generateEndlessWaves(seed, seconds);
}

const WAVE_TYPES = new Set(['stream', 'formation', 'heavy', 'mines', 'rush', 'missiles', 'supply', 'helix', 'crossfire', 'column', 'convoy', 'ambush', 'gauntlet']);
const ENEMY_KINDS = new Set(['scout', 'fighter', 'bomber', 'blimp', 'heli', 'stealth', 'jet', 'drone', 'mine', 'missile', 'supply']);

/** Checks a wave list parsed from a community mission file (docs/WAVES.md). */
export function validateWaves(waves: unknown): boolean {
  if (!Array.isArray(waves) || waves.length === 0) return false;
  for (const w of waves as Record<string, unknown>[]) {
    if (!w || typeof w !== 'object') return false;
    if (typeof w.at !== 'number' || !Number.isFinite(w.at) || w.at < 0) return false;
    if (typeof w.type !== 'string' || !WAVE_TYPES.has(w.type)) return false;
    if (w.kind !== undefined && (typeof w.kind !== 'string' || !ENEMY_KINDS.has(w.kind))) return false;
    if (w.count !== undefined && (typeof w.count !== 'number' || w.count < 1 || w.count > 64)) return false;
    if (w.from !== undefined && !['left', 'right', 'top', 'both'].includes(w.from as string)) return false;
    if (w.type === 'stream' && (w.kind === undefined || w.count === undefined || typeof w.gap !== 'number' || w.from === undefined)) return false;
    if (w.type === 'formation' && (w.kind === undefined || typeof w.cols !== 'number' || typeof w.rows !== 'number' || typeof w.y !== 'number')) return false;
    if (w.type === 'heavy' && (w.count === undefined || !['bomber', 'blimp', 'heli', 'stealth'].includes(w.kind as string))) return false;
  }
  return true;
}
