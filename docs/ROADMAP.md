# Roadmap and pathways

Current state: version 1.2.0 pre-release. The browser build is complete and tested in headless browsers. The Board build installs and launches on a Board to the title screen; arrow-piece play there is still being verified.

## Pathway 1: Board hardware (highest priority)

Goal: a verified Board build.

1. Piece Set Models are on hand in `assets/models/` (Arcade is the active `model.tflite`; Ants Go Marching, Chop Chop and Magic Shop are kept beside it). See [BOARD_DEVICE.md](BOARD_DEVICE.md).
2. Pack and install: done, and the game reaches the title screen on the Board. `npm run push:board` repeats it in one step.
3. Confirm arrow pieces join pilot pads, and that a lifted piece rebinds to its seat.
4. Confirm the piece orientation mapping. Fix it if the aim runs backwards.
5. Confirm fingers and pieces work together.
6. Measure frame rate. Target 60 fps at 1920 × 1080.
7. Confirm the audio mix on the console's speakers.
8. Publish the Board build as a pre-release on GitHub only after the checks above pass. Move the tag to a full release afterwards.

## Pathway 2: Sound

Goal: sound that a person has approved.

- Listen to every effect, loop and tune on a real speaker and fix anything harsh, too loud or too quiet.
- Check the per-sound limits in `audio.ts` during a dense fight.
- Consider a separate mix for the Board's speakers.

## Pathway 3: Balance and difficulty

Goal: missions that feel fair to people, not only to computer pilots.

- Run playtests with 1, 2 and 4 people.
- Tune boss HP, wave density and crate pull from the playtest results.
- Consider an easier and a harder mode that changes only the numbers in `levels.ts`, `bosses.ts` and `upgrades.ts`.

## Pathway 4: Content

- Add missions beyond the five now in `levels.ts`. Each needs a theme, waves and a boss.
- Add enemy types. Each needs a spec in `enemies.ts`, a sprite in `sprites.ts`, and a sound check.
- Add a boss per biome variant.

## Pathway 5: Platforms

- macOS app: a WKWebView wrapper around the single-file web build. Not started.
- Other browsers: the web build already runs in Chromium and WebKit.
- Mobile: touch is supported, but the layout has not been tested on phones.

## Pathway 6: Publishing

- Board: the developer terms allow distribution on the developer's own site and on third-party platforms with no revenue share. Before a public Board launch, confirm the title's use of the word "Board" with hello@board.fun.
- Website: the web build is served at batesai.org/soar/. See [RELEASING.md](RELEASING.md).

## Ideas, not scheduled

- Co-op revive: a downed pilot can be revived by an ally flying through them.
- Leaderboards per mission.
- Pilot names and custom colours.
