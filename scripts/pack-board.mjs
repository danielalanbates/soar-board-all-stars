// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Builds the installable Board package. Needs a Piece Set Model from dev.board.fun.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: 'inherit' });
const model = process.env.BOARD_MODEL ?? `${root}model.tflite`;

if (!existsSync(model)) {
  console.error(
    [
      'No Piece Set Model found.',
      'Download the model for your arrow Pieces (Board Arcade) from https://dev.board.fun',
      `and save it as ${root}model.tflite, or set BOARD_MODEL to its path.`,
    ].join('\n'),
  );
  process.exit(1);
}

run('npx', ['vite', 'build', '--mode', 'board']);
copyFileSync(model, `${root}dist-board/model.tflite`);
run('npx', ['web-pack', 'dist-board', '--package-id', 'org.batesai.soarboardallstars', '--name', 'Soar Board All Stars']);
