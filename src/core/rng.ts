// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.

export type Rng = () => number;

/** Small seeded generator (mulberry32) so a run can be reproduced in tests. */
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const range = (r: Rng, a: number, b: number): number => a + (b - a) * r();
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
