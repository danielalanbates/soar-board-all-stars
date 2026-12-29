<!-- Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved. -->
# Adding content checklists

The repeatable paths for new content. Every step ends with a test or a gate;
`npm run check && npm test` must pass before any of this is done.

## Adding an enemy kind

1. **Spec first.** Add the kind to `SPECS` in `src/core/enemies.ts`: hull,
   radius `r`, score, size class (1 small / 2 mid / 3 large), drop chance.
   Add the kind to the `EnemyKind` type and anywhere `Record<EnemyKind, …>`
   appears (the compiler will find them).
2. **Behaviour.** Give it a movement mode + fire pattern in `enemies.ts`
   (`updateEnemy`), following an existing kind. Keep off-screen enemies
   cheap: they still update, so no allocations in the hot path.
3. **Sprite, made in code.** Paint it in `src/render/sprites.ts` like the
   other kinds (canvas paths only, no assets). Add it to the enemy sprite
   map so the codex can draw it. Every kind needs a distinct silhouette —
   shape coding is the accessibility model.
4. **Sound check.** New shots/explosions reuse `SOUNDS` in
   `src/audio/synth.ts`; add an entry only if the kind needs its own voice.
   `tests/sound.test.ts` enumerates every entry automatically.
5. **Codex.** Add the kind to the codex page list in
   `src/render/screens.ts`; `seen`/`kills`/`deathsBy` tracking is automatic.
6. **Waves.** Use it in `src/core/levels.ts` wave lists, or in
   `generateRandomWaves` pools. Run `node scripts/balance.ts 1`.
7. **Tests.** `tests/rules.test.ts` patterns: spawn it, step it, assert it
   fires/moves/dies and pays its spec score. Large kinds (size ≥ 2) also
   feed `kindKills`, kill-feed notices and codex tallies for free.

## Adding a boss (or boss part)

1. **Parts list.** Define parts (kind, hull share, radius) in
   `src/core/bosses.ts`; the boss builder scales hull by pilots, mission and
   squad power — do not hardcode final hull numbers.
2. **Armour rule.** If a part gates damage (core armoured until guns break),
   follow the existing `coreArmored` pattern and its tests.
3. **Patterns.** Movement + attacks in `bosses.ts`; telegraphs first
   (laserCharge events, bay glows), damage second. Every attack needs a
   counter-play a solo pilot can execute.
4. **Sprite.** Paint the boss and parts in `src/render/sprites.ts` (code
   only). Boss sprites are cached; keep part counts sane for the cache.
5. **Music phase.** Boss tracks crossfade by phase in `src/audio/synth.ts`
   (SONGS); reuse the phase system instead of new machinery.
6. **Mission wiring.** Set the boss kind on a `LevelDef` in
   `src/core/levels.ts`, add its intro tip (`BOSS_TIP` in
   `src/render/screens.ts`), and its flawless achievement id
   (`flawless-<kind>` in `src/core/campaign.ts`).
7. **Tests.** Boss enumeration in the determinism smoke test spawns every
   level's boss; add attack/armour cases next to the existing ones.
   Balance: `node scripts/balance.ts 2` — watch `boss=` times per pilot count.

## Adding a mission

1. **LevelDef.** Add the theme, subtitle, par score and wave list in
   `src/core/levels.ts`. Wave lists are data: `{ at, type, kind, … }`
   entries; validate with `validateWaves` (tests cover it).
2. **Boss pick.** Choose an existing boss kind or add one (checklist above).
   The mission ends when the wave list runs out and the boss falls.
3. **Landmark/weather.** Themes pick their ground painting and weather in
   the renderer; reuse a theme unless the mission needs new art (paint it
   in code in `src/render/`).
4. **Modifiers/objectives.** Mission modifiers (`dense`, `glass`, …) are in
   `src/core/difficulty.ts`; objectives ride wave types in `world.ts`.
5. **Playtest data.** `node scripts/balance.ts 2` must clear it at 1–4
   pilots. Read the `boss=` time and `downs` before shipping.
6. **Docs.** Update the mission table in [DESIGN.md](DESIGN.md) and
   [WAVES.md](WAVES.md) if the wave format changed. A community mission can
   also land as JSON in `docs/examples/` (validated by tests).
