# Soar Board All Stars

Four-player air combat for the Board tabletop console and the browser. Each pilot flies an arrow piece, shoots down airplanes, jets, bombs and blimps, and chases a boss at the end of every mission. Upgrades float in during the fight, show on the ship, and stay with each pilot's arrow from one mission to the next.

Status: version 1.4.0, pre-release. The browser build is tested. The Board build installs and launches on a Board; arrow-piece play on hardware is still being verified. See [docs/ROADMAP.md](docs/ROADMAP.md).

## Play

| Pilot | Move | Aim | Bomb | Menu OK |
|---|---|---|---|---|
| 1 | W A S D | Q / E | F | Space |
| 2 | Arrow keys | , / . | / | Enter |
| Gamepad | Left stick or D-pad | | X (button 2) | A |

Touch and mouse fly a ship too: drag with a finger or move the pointer. With the mouse, scroll to turn the ship and aim, and right-click (or two-finger click) to drop a bomb. Guns fire on their own. Escape or P pauses.

## Try it without a Board

Open the web build in a browser, click Take Off, click a numbered pad, cycle your callsign, airframe, wing paint or flame crest if you like, then click Launch. The mouse plays the part of the arrow piece.

On the Board, each pilot sets an arrow piece down to join. Lift a piece and set it back down to drop a smart bomb.

Upgrade crates drift gently toward the nearest ship, but you still have to fly over them to collect them. There are 24 kinds of upgrade, each ranked up to 10, and every rank bolts a new visible part onto your ship: another barrel, a rocket tube, an armor diamond, a shield emitter, a wingman drone, a bomb on the tail rack, and more. Guns never run out.

Every mission and boss has its own music. It can be switched off in Settings.

## Build

Requires Node 23.6 or newer.

```
npm install
npm run dev            # http://localhost:5199
npm test               # node:test suite
npm run check          # type check
npm run build          # dist/index.html: one self-contained file, no Board SDK
npm run build:board    # dist-board/: Board build, includes the Board SDK
npm run pack:board     # needs model.tflite, see docs/BOARD_DEVICE.md
npm run push:board     # pack, install on the paired Board and launch
```

Review shortcut: `?demo=4&level=3` opens a four-pilot computer demo at mission 3.

## Layout

- `src/core/` game rules. No DOM, so it runs headless in tests.
- `src/render/` Canvas 2D drawing. All art is drawn in code.
- `src/audio/` Web Audio. Every sound and every tune is synthesized in code.
- `src/input/` pilots, pieces, touch, keyboard and gamepad. `platform-*.ts` adapts the browser and Board builds.
- `src/app/` screens and mission flow.
- `tests/` unit tests. `scripts/` single-file bundling, Board packing and the balance report.

More detail: [AGENTS.md](AGENTS.md) and [docs/](docs/).

## License

PolyForm Noncommercial 1.0.0 with a commercial-use rider. See [LICENSE](LICENSE).

Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.

The Board SDK is third-party software. It is installed from npm and is not copied into this repository. It keeps its own terms.

Contact: [batesai.org](https://batesai.org) · help@batesai.org
