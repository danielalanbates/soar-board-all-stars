# Community missions

A mission file is JSON: an array of level definitions. `docs/examples/missions.json`
is a complete example that validates with `validateWaves` in `src/core/levels.ts`
and loads through the world's `levelOverride` constructor argument.

A level has `name`, `subtitle`, `theme` (`coast|canyon|city|arctic|strato`),
`boss` (`zeppelin|colossus|carrier|aces|leviathan`), a `waves` array, and
optionally `objective` (`bomber|rush|formation|escort` plus `count`),
`parScore` and `parTime`.

Each wave starts at `at` seconds on the mission clock:

| type | fields | behaviour |
|---|---|---|
| `stream` | `kind`, `count`, `gap`, `from` (`left|right|top|both`) | a line of flyers entering together |
| `formation` | `kind`, `cols`, `rows`, `y` | a screen that settles, then dives together |
| `heavy` | `kind` (`bomber|blimp|heli|stealth`), `count` | slow heavyweights |
| `mines` | `count` | drifting mines across the sky |
| `rush` | `count` | jets screaming down at the squad |
| `missiles` | `count` | homing missiles |
| `supply` | — | a crate plane crossing the sky |
| `helix` | `kind`, `count` | sine-weaving flyers in a staggered stream |
| `crossfire` | `count` | jets crossing from both sides at once |
| `column` | `kind`, `count` | flyers dropping in one lane |
| `convoy` | `count` | bombers with fighter escorts |
| `ambush` | `count` | stealth craft materialising mid-sky |
| `gauntlet` | `count` | a mine corridor with one clear lane |

Validation rules (`validateWaves`): `at` is a non-negative number, `type` is one
of the above, `kind` (when present) is a known enemy, `count` is 1–64,
`from` is a known side, and stream/formation/heavy waves carry their required
fields. Anything else is rejected whole rather than partially applied.
