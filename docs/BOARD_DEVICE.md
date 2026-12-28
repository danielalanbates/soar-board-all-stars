# Board device build

## Hardware and software

- Board tabletop console: 23.8-inch display at 1920 × 1080. Games run in an Android WebView.
- Board Web SDK: `@board.fun/web-sdk@1.0.0-beta.6.1` (devDependency, proprietary, third-party).
- Packer: `@board.fun/web-pack@1.0.0-beta.3`, binary `web-pack`.
- Install tool: `board-connect` CLI.

## Piece model

The packer needs a Piece Set Model file named `model.tflite`. It comes from the Board developer portal at https://dev.board.fun, which needs a developer login. It is gitignored and must not be committed.

The model on hand is Ants Go Marching v0.1.3. It has been packed, installed and launched on the Board, and the title screen runs there. Whether the arrow piece belongs to this set is unverified until pieces are tried on the device; finger input works through the same model either way.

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

`scripts/push-board.sh` pairs with `board-connect` (tap Approve on the Board the first time; pairing is then saved on the computer), builds and packs with `scripts/pack-board.mjs`, installs the package with `--launch`, and saves a screenshot of the launched game to `release/board-launch.png`. It needs the `board-connect` CLI (`curl -fsSL https://dev.board.fun/connect/install | sh`) and `model.tflite`; without the model it stops before packing. Check the CLI help before running it, since the beta may have changed.

## Contacts

The SDK reports contacts with these fields:

- `contactId`: changes when a piece is lifted and set back down.
- `x`, `y`: display pixels, y pointing down.
- `orientation`: degrees. The direction convention is unverified on hardware.
- `glyphId`: 0 for a finger, 1 or more for a piece.
- `isTouched`, `phase`, `ended`.

`main.ts` divides positions by `devicePixelRatio` and maps them into game coordinates with `Renderer.toGame`.

## Open items before a Board release

1. Get `model.tflite` and check that the arrow piece's glyph matches the pilot pads.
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
