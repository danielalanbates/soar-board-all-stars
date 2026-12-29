#!/bin/sh
# Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
# Build, pack and install the Board build on the paired Board, then launch it.
# Needs model.tflite (see docs/BOARD_DEVICE.md) and the board-connect CLI:
#   curl -fsSL https://dev.board.fun/connect/install | sh
set -eu
cd "$(dirname "$0")/.."

BC=$(command -v board-connect || true)
if [ -z "$BC" ] && [ -x "$HOME/.local/bin/board-connect" ]; then
  BC="$HOME/.local/bin/board-connect"
fi
if [ -z "$BC" ]; then
  echo "board-connect CLI not found. Install it with:"
  echo "  curl -fsSL https://dev.board.fun/connect/install | sh"
  exit 1
fi

# Pairs once (tap Approve on the Board) unless BOARD_HOST is given; a no-op when already paired.
if [ -n "${BOARD_HOST:-}" ]; then
  BOARD_FLAG="--board $BOARD_HOST"
else
  BOARD_FLAG=""
  "$BC" pair --name soar-build
fi

# Builds dist-board/, packs <appId>.webapp.zip, writes board.config.json on first run.
node scripts/pack-board.mjs

ZIP=$(ls -t *.webapp.zip | head -n 1)
echo "Installing $ZIP"
if [ -n "$BOARD_FLAG" ]; then
  "$BC" --board "$BOARD_HOST" install "$ZIP" --launch
else
  "$BC" install "$ZIP" --launch
fi

mkdir -p release
cp "$ZIP" release/
sleep 5
if [ -n "$BOARD_FLAG" ]; then
  "$BC" --board "$BOARD_HOST" screenshot --out release/board-launch.png || true
else
  "$BC" screenshot --out release/board-launch.png || true
fi
echo "Done. Screenshot saved to release/board-launch.png"
