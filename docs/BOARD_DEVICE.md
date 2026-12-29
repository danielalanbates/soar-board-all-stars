# Board device build

## Hardware and software

- Board tabletop console: 23.8-inch display at 1920 × 1080. Games run in an Android WebView.
- Board Web SDK: `@board.fun/web-sdk@1.0.0-beta.6.1` (devDependency, proprietary, third-party).
- Packer: `@board.fun/web-pack@1.0.0-beta.3`, binary `web-pack`.
- Install tool: `board-connect` CLI.

## Piece model

The packer needs a Piece Set Model file named `model.tflite`. It comes from the Board developer portal at https://dev.board.fun, which needs a developer login. It is gitignored and must not be committed.

Four models are kept locally in `assets/models/` (gitignored): Arcade v1.4.2, Ants Go Marching v0.1.3, Chop Chop v1.4.0 and Magic Shop v0.2.1. Arcade is the active `model.tflite` in the project root: the arrow piece is expected to be a ship token of the Arcade set. Ants Go Marching was packed, installed and launched first, and the title screen runs on the Board either way; finger input works through the same model. Whether the arrow reads cleanly in the Arcade set is unverified until pieces are tried on the device.

The packer writes the app ID into `board.config.json`. Commit that file once it exists.

## Build and install

```
npm run build:board                # dist-board/
cp /path/to/model.tflite .         # local only, never committed
npm run pack:board                 # produces the Board package
```

To push an update to the paired Board in one step:

```
npm run push:board
```

`scripts/push-board.sh` pairs with `board-connect` (tap Approve on the Board the first time; pairing is then saved on the computer), builds and packs with `scripts/pack-board.mjs`, installs the package with `--launch`, and saves a screenshot of the launched game to `release/board-launch.png`. It needs the `board-connect` CLI (`curl -fsSL https://dev.board.fun/connect/install | sh`) and `model.tflite`; without the model it stops before packing. Check the CLI help before running it, since the beta may have changed. The pack includes `assets/icon-512.png` (from `assets/icon.svg`) as the library icon.

## Contacts

The SDK reports contacts with these fields:

- `contactId`: changes when a piece is lifted and set back down.
- `x`, `y`: display pixels, y pointing down.
- `orientation`: degrees. The direction convention is unverified on hardware.
- `glyphId`: 0 for a finger, 1 or more for a piece.
- `isTouched`, `phase`, `ended`.

`main.ts` divides positions by `devicePixelRatio` and maps them into game coordinates with `Renderer.toGame`.

## Open items before a Board release

1. With the Arcade model installed, check that the arrow piece's glyph matches the pilot pads. Try the kept alternates in `assets/models/` if it does not.
2. Check piece orientation on hardware. Fix the angle mapping in `InputManager` if it runs backwards.
3. Check touch and piece input together on hardware.
4. Check frame rate at 1920 × 1080 on the console.
5. Check the sound mix on the console speakers.
6. Check the pause menu's Restart and sound controls.
7. Terms: the Board developer terms let developers distribute programs on their own sites and third-party platforms with no revenue share. They also forbid in-game links to other games or stores. They also bar using Harris Hill trademarks to market a game without written permission. Before any public Board launch, ask hello@board.fun whether the title may keep the word "Board".

## Terms that apply

- The SDK may be distributed only as part of the game.
- The SDK must not be placed under a source-disclosure licence.
- This repository does not copy the SDK. It depends on it through npm, and the Board build bundles it.


## SDK version pin

Tested combinations (update this table on every SDK bump; the pack dry run
validates the model file, not the SDK):

| SDK (`@board.fun/web-sdk`) | Pack (`@board.fun/web-pack`) | Piece Set Model | Status |
| --- | --- | --- | --- |
| `^1.0.0-beta.6.1` | `^1.0.0-beta.3` | Arcade set (`model.tflite`, ~0.9 MB) | current |

Upgrade checklist: bump both pins together in `package.json`, run
`npm run check`, `npm test`, `npm run build:board`, then
`node scripts/pack-board.mjs --dry-run`. The beta SDKs can change the
contact/save APIs without major-version warnings — retest piece reclaim,
lift-to-bomb and save/load on hardware after any bump (see the checklist
above) before tagging a release.
