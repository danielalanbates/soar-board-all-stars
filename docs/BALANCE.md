<!-- Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved. -->
# Balance tuning guide

How to run the bot balance pass, read it, and adjust the numbers when a change
moves the sky. The numbers themselves live in `src/core/difficulty.ts`,
`src/core/levels.ts`, `src/core/enemies.ts` (SPECS), `src/core/bosses.ts`
(boss scaling) and `src/core/upgrades.ts`.

## Run it

```
node scripts/balance.ts 2
```

The argument is the number of seeds per squad size. It flies every mission
with 1, 2, 3 and 4 bot pilots, up to three attempts per mission (a retry keeps
banked upgrades, like the real hangar), and prints one line per attempt:

```
pilots=4 seed=2
  M5 try1 cleared  200s boss=187s hits=0 downs=0 crates=11.5 upgrades=32.8 reserves=15
```

- `boss=` is when the boss went down (--- when it never did).
- `hits`/`downs` count player hits and deaths across the squad.
- `upgrades` is the average upgrade ranks carried per pilot at the end.
- `reserves` left shows the margin.

A clean run clears every mission at every pilot count on try 1. The CI gate
runs `node scripts/balance.ts 1` and fails the build if any mission cannot be
cleared (`scripts/perf-gate.mjs`, `release-check.mjs`).

## Read it

- **A mission fails at 1 pilot but clears at 4:** the solo ramp is too steep.
  Look at enemy HP scaling (`src/core/enemies.ts`) and boss scaling
  (`1 + 0.62 × (pilots − 1)` in `src/core/bosses.ts`), not at raw firepower.
- **Everything clears too fast (boss times shrink, reserves untouched):** the
  last change added too much player power (a new upgrade, a damage buff).
  Trim the new numbers in `upgrades.ts` first; check `boss=` times before/after.
- **Deaths (downs) spike after the death-wipes-loadout rule:** bots that die
  restart factory-fresh, so a death-heavy mission snowballs. If bots cannot
  recover, the mission's bullet density is too high for a rebuilding pilot —
  ease enemy fire pace in `difficulty.ts` before touching reserves.
- **Crate income looks wrong:** `crates` is per pilot. Supply planes arrive on
  a cadence in `world.ts`; the drop tables are in `enemies.ts` (SPECS
  `dropChance`) and crate odds in `world.ts`.

## Tune

1. Change one number at a time.
2. Re-run `node scripts/balance.ts 2` and compare boss times and downs.
3. Run `npm test` — several tuning constants are locked by tests
   (determinism hash, boss enumeration, upgrade catalog shape). Update the
   test only when the change is deliberate, and say so in the commit.
4. Full gate before calling it done: `npm run release:check -- --skip-site`.

## Difficulty knobs

`src/core/difficulty.ts` holds the per-difficulty spec: fire pace, boss hull
multiplier, hostile speed, score multiplier, and the cadet reserve bonus.
Mission-level numbers (par scores, wave lists) live in `src/core/levels.ts`.
Co-op scaling formulas are documented in [DESIGN.md](DESIGN.md) and locked
next to the code that uses them.
