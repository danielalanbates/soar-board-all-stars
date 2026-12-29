# AGENTS.md

Guide for any AI agent (Claude, Muse, or another) continuing this project. Everything needed to work on it is in this repository.

## Where things live

- Code: this repository. Source of truth is the owner's Google Drive copy, which has `origin` pointing at GitHub `danielalanbates/soar-board-all-stars`.
- Builds: run from a throwaway copy outside any cloud-synced folder, so `node_modules` does not sync. Copy the sources, run the build there, and copy results out. Never build inside Drive or iCloud.
- Releases: GitHub releases. Each release attaches the single-file web build as a zip. See [docs/RELEASING.md](docs/RELEASING.md).
- Website: the web build is also served at batesai.org/soar/ from the `danielalanbates/website` repository. See [docs/RELEASING.md](docs/RELEASING.md).

## Rules

- No personal information in the repository, commits, issues or releases. That means no email addresses other than the public contact, no home or cloud-drive paths, no device names and no account identifiers. The public contact is help@batesai.org.
- Every source file starts with the copyright line: `// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.`
- All art and sound is created in code. Do not add third-party images, fonts or audio files.
- No emoji in the game or the docs.
- Public files carry no change log and no notes on why things changed. Plans and decisions go in `docs/`, written as current state.
- Never commit `model.tflite`, Board SDK source or private keys. `board.config.json` holds the app ID minted by the packer. It is not secret and should be committed once it exists.
- Before a commit: `npm run check && npm test && npm run build`.
- Use `npm run build` for releases. The web build must not contain the Board SDK.

## Architecture in one paragraph

`src/core/World` advances the simulation one step at a time from pilot inputs and emits events. `src/app/App` owns the screens (title, lobby, intro, play, paused, failed, hangar, victory) and turns the player's input into missions. `src/render/Renderer` and `src/audio/Audio` only read the world and its events. `src/input/InputManager` maps keyboard, gamepad, touch, mouse and Board pieces to pilots. `#platform` resolves to `platform-web.ts` in the browser and `platform-board.ts` in the Board build. Full detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Current state

- Version 1.4.0 pre-release.
- Browser build: tested by headless screenshots of biomes, bosses, lobby (with per-pilot callsign, airframe silhouette, wing livery, and engine flame/motto customization), pause, failure, victory, settings, and Codex, plus ship art at upgrade ranks 0, 5 and 10. No console errors. Unit tests pass.
- Balance: computer pilots clear all five missions with 1, 2 and 4 pilots. See [docs/DESIGN.md](docs/DESIGN.md).
- Board hardware: the v1.4.0 package (`f5f51394-d4ca-4008-8a58-50313593c1c7`) installs and launches cleanly with zero error logs on the Board (note: `board-connect screenshot` captured a blank frame while the panel display was in standby). Piece tracking tolerates short dropouts, and the active Piece Set Model is Arcade (`assets/models/`).
- Not yet verified with people placing Pieces: pad joining with the Arcade model, the arrow piece's orientation mapping, and the sound mix. A person has not listened to the sounds or the music.

## Where to start

1. Read [docs/ROADMAP.md](docs/ROADMAP.md) for the open pathways.
2. Run `npm test`, `npm run check` and `npm run build`.
3. Run `node scripts/balance.ts 2` to see how computer pilots fare after any rule change.
4. Use `?demo=N&level=L` in the browser to jump to a mission. `window.soar.app.advance(seconds)` fast-forwards time.
