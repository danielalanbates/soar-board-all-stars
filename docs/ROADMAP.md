# Roadmap and pathways

Current state: version 1.4.0 pre-release. The browser build is complete and tested in headless browsers. The Board build installs and launches on a Board to the title screen; arrow-piece play there is still being verified.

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

- Online cross-device leaderboards per mission (local per-mission/per-mode boards are already built).
- Additional endless mutators and mission routes beyond Mission 5.


## Appendix: IMPROVEMENTS-1000 cross-reference

Item ranges from [IMPROVEMENTS-1000.md](IMPROVEMENTS-1000.md) by pathway
(ledger: [PROGRESS-1000.md](PROGRESS-1000.md); blocked items:
[FAILURES-1000.md](FAILURES-1000.md)).

| Pathway | IMP ranges |
| --- | --- |
| 1 Board hardware | 361–420 (pieces), 931, 940, 948, 949, 957, 958 |
| 2 Sound | 671–720 (audio), 899–901, 910 |
| 3 Balance and difficulty | 291–360 (missions), 421–470 (solo/bots), 771–810 (score), 992 |
| 4 Content | 81–150 (upgrades), 151–220 (enemies), 221–290 (bosses), 988–990 |
| 5 Platforms | 952–955, 966, 979, 993 |
| 6 Publishing | 995–1000, release gates 967–970 |
| Progression and saves | 721–770 |
| Modes and replayability | 811–860 |
| Onboarding | 861–890 |
| Accessibility | 891–930, 969 |
| Performance and reliability | 931–970 |
| Code, tests and tooling | 971–1000 |
