<!-- Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved. -->
# Pick your first issue

Twenty beginner-sized contributions from [IMPROVEMENTS-1000.md](IMPROVEMENTS-1000.md) —
some already landed (study them as the pattern), some still open polish. The file to
touch and the gate that proves it are listed either way. Most are an evening's work.
Read [AGENTS.md](../AGENTS.md) first: all art and sound are made in code, no
third-party assets, and every change ends with `npm run check && npm test`.

| IMP | Item | Start in | Prove it with |
| --- | --- | --- | --- |
| 519 | Dwell-ring audit on menus | `src/render/screens.ts` | screenshot tour |
| 557 | Board save-sync indicator polish | `src/render/screens.ts`, `src/input/platform-board.ts` | `tests/board.test.ts` |
| 559 | Build date beside the version on title | `src/main.ts`, `src/render/screens.ts` | screenshot tour |
| 577 | One more ground-landmark detail per theme | `src/render/renderer.ts` | `npm run shots` |
| 603 | Crate-kind glyph audit | `src/render/sprites.ts` | screenshot tour |
| 616 | Contrail variety at high thrusters | `src/render/fx.ts` | screenshot tour |
| 630 | High-contrast background toggle wiring | `src/core/campaign.ts`, `src/render/renderer.ts` | `tests/improvements.test.ts` |
| 683 | Hangar pick sound variant | `src/audio/synth.ts` | `tests/sound.test.ts` |
| 699 | UI tick pitches per screen | `src/audio/synth.ts`, `src/app/app.ts` | `tests/sound.test.ts` |
| 717 | Crate expiry beep already pans — add distance dimming | `src/audio/synth.ts` | `tests/sound.test.ts` |
| 728 | Last-saved timestamp also in Settings | `src/render/screens.ts` | `npm test` |
| 745 | More parseCampaign fuzz shapes | `tests/improvements.test.ts` | `npm test` |
| 761 | A new settings default migrating safely | `src/core/campaign.ts` | `npm test` |
| 802 | Weekly summary line variants on title | `src/render/screens.ts` | screenshot tour |
| 859 | Mode-select explanation lines | `src/app/app.ts` (modes layout) | screenshot tour |
| 879 | Glossary entries on the codex help page | `src/render/screens.ts` | screenshot tour |
| 889 | More comfort-page help lines in codex | `src/render/screens.ts` | screenshot tour |
| 929 | Difficulty label wording | `src/app/app.ts` | `npm test` |
| 965 | Write the next release's delta notes | `docs/RELEASING.md` | review |
| 994 | Pack dry-run coverage for a new Board model | `scripts/pack-board.mjs` | `node scripts/pack-board.mjs --dry-run` |

## How the gates work

- `npm run check` — the type checker. Must be clean.
- `npm test` — the full suite (sim rules, input, sound, app flow).
- `node scripts/balance.ts 1` — bots fly every mission at 1–4 pilots.
- `npm run shots` — headless screenshot tour into `shots/` for eyeballing UI.
- `npm run release:check -- --skip-site` — everything, with a PASS/FAIL line
  per gate.

Open the improvement with the [issue template](../.github/ISSUE_TEMPLATE/improvement.md)
and name the IMP number in the title.
