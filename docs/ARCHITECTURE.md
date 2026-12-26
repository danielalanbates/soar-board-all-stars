# Architecture

## Layers

| Layer | Path | Depends on | Notes |
|---|---|---|---|
| Rules | `src/core/` | nothing | No DOM. Runs in Node for tests and balance runs. |
| Input | `src/input/` | core types | Pilots, pieces, keyboard, gamepad, touch, mouse. |
| Render | `src/render/` | core, app view types | Canvas 2D. Reads the world, never writes it. |
| Audio | `src/audio/` | core events | Web Audio. Reads events and the world. |
| App | `src/app/` | all of the above | Screen state machine and mission flow. |
| Entry | `src/main.ts` | everything | Wires browser or Board events into the app. |

## Simulation (`src/core`)

- `World` (`world.ts`) owns the ships, enemies, bosses, bullets, pickups and the mission status (`playing`, `cleared` or `failed`). `step(dt, inputs)` advances the simulation and fills `world.events` with `SimEvent`s.
- `levels.ts` holds the five missions. Each mission is a timed list of waves. Wave types: stream, formation, heavy, mines, rush, missiles, supply.
- `enemies.ts` holds enemy specs and their movement behaviours (sine, path, formation, dive, hover, cross, drift, home, leave).
- `bosses.ts` holds boss parts, armour and attack patterns. HP scales with pilot count and mission number.
- `campaign.ts` holds per-pilot progress. `participant` gives a pilot's loadout. `bankProgress` applies a result. `serialize` and `parseCampaign` save and load it, and tolerate damaged data.
- `upgrades.ts` holds the upgrade table, hull size and the upgrade count used to scale bosses. See [DESIGN.md](DESIGN.md).
- `bot.ts` is a computer pilot. It drives the demos and the balance runs.
- `rng.ts` is a seeded generator used by the simulation and the tests.

Pilots are identified by `slot` (0 to 3). Upgrades belong to the slot's arrow in the campaign, so they carry from mission to mission.

## Input (`src/input`)

- `InputManager` keeps seats. A seat is a pilot slot joined by one source: a Board piece, touch, mouse, keyboard set, or gamepad.
- Board pieces arrive as contacts with a `contactId` and a `glyph`. A lifted piece gets a new `contactId` when it returns. The manager rebinds it to its old seat by glyph, then by nearest position.
- Touch drags are relative, so a finger does not make the ship jump.
- The mouse flies one seat, at the pointer; the wheel turns it.
- If the console cannot read the stored save, nothing is written for that session.
- A lifted piece that comes back down and is set down again sends a smart-bomb request.
- `platform.ts` defines the platform interface. `platform-web.ts` uses `localStorage` and no SDK. `platform-board.ts` uses the Board SDK, its save API, and the Board pause menu.

## Rendering (`src/render`)

- `renderer.ts` sets up the canvas, maps display coordinates to game coordinates (`toGame`), and draws each frame.
- `sprites.ts` draws every plane, boss and pickup once and caches the result. Pilot ships are drawn from their loadout and repainted when it changes.
- `background.ts` builds one tiled background per biome: coast, canyon, city, arctic and stratosphere.
- `hud.ts` draws the pilot panels, upgrade badges, hull pips, shields, the boss bar and the pause button.
- `screens.ts` draws the title, menus, hangar and victory screens.
- `fx.ts` holds particles, labels and screen shake.
- `draw.ts` holds shared helpers, including `outlined` text for readability over any terrain.

## Audio (`src/audio`)

- `synth.ts` generates every sound as a `Float32Array` at 32 kHz. `SOUNDS` holds one-shot effects. `LOOPS` holds engine and wind beds.
- `music.ts` holds seven original tunes as notes and renders each into a seamless 16-bar loop at 22.05 kHz: menus, five missions and the bosses. A tune is rendered when first needed.
- `audio.ts` turns events into sounds, with voice limits so a busy fight does not stack hundreds of copies. Engine beds follow the enemies on screen, and their pan follows their position.
- A master ceiling keeps the mix modest. The default volume is half the slider's range.
- Loops must not click at their join point. `tests/sound.test.ts` checks this.

## App flow (`src/app`)

- `App` runs the screen state machine and the lobby. A pad is taken by a piece held for a short moment. A piece resting on a menu control presses it after about 0.9 seconds. Pieces already resting when a screen opens are ignored. A new arrow set down mid-mission joins after a short hold (`DROP_IN`).
- The hangar offers upgrades to each pilot in turn, then starts the next mission.
- `demo(players, level)` and `advance(seconds)` are review tools. Bots never write to saved progress.

## Build

- `npm run build` runs Vite, then `scripts/single-file.mjs`, which inlines the script into one `dist/index.html`. The web build never imports the SDK.
- `npm run build:board` runs Vite in `board` mode. The `#platform` alias resolves to `platform-board.ts`. Output goes to `dist-board/`.
- `npm run pack:board` runs `scripts/pack-board.mjs`, which calls `web-pack` with the piece model. See [BOARD_DEVICE.md](BOARD_DEVICE.md).

## Tests and balance

- `npm test` runs `node --test` over `tests/*.test.ts`. Node 23.6 or newer strips the types directly, so there is no compile step for tests. Imports use `.ts` extensions.
- `tests/campaign.test.ts` finishes a full campaign with computer pilots for 1, 2, 3 and 4 pilots.
- `tests/rules.test.ts` covers upgrade crates, enemy fire, crate drift, smart bombs, parked ships, failure, persistence and save data.
- `tests/input.test.ts` covers pieces, rebinding, touch drags and bombs from keys and gamepads.
- `tests/app.test.ts` covers joining mid-mission, the console menu, mouse seats and the preview mode.
- `tests/board.test.ts` covers saving on the console, with the SDK replaced by a stand-in.
- `tests/sound.test.ts` checks that every sound and tune is audible, never clips, and that loops join cleanly.
- `node scripts/balance.ts [seeds]` plays every mission with computer pilots and prints the result of each attempt.
