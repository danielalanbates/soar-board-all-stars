// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Builds the installable Board package. Needs a Piece Set Model from dev.board.fun.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, statSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: 'inherit' });
const model = process.env.BOARD_MODEL ?? `${root}model.tflite`;

const dryRun = process.argv.includes('--dry-run');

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

// Model sanity: a Piece Set Model is a few MB. Near-zero or huge means the wrong file.
const modelMb = statSync(model).size / 1048576;
if (modelMb < 0.5 || modelMb > 100) {
  console.error(`Piece Set Model at ${model} is ${modelMb.toFixed(1)} MB — expected a few MB. Wrong download?`);
  process.exit(1);
}
console.log(`Piece Set Model ${modelMb.toFixed(1)} MB at ${model}`);

run('npx', ['vite', 'build', '--mode', 'board']);
if (dryRun) {
  if (!existsSync(`${root}dist-board/index.html`)) {
    console.error('FAIL dry run: dist-board/index.html missing after build');
    process.exit(1);
  }
  copyFileSync(model, `${root}dist-board/model.tflite`);
  console.log('pack-board dry run: PASS (model sane, board bundle builds, web-pack skipped)');
  process.exit(0);
}
copyFileSync(model, `${root}dist-board/model.tflite`);
const pack = ['web-pack', 'dist-board', '--package-id', 'org.batesai.soarboardallstars', '--name', 'Soar Board All Stars'];
const icon = `${root}assets/icon-512.png`;
if (existsSync(icon)) {
  copyFileSync(icon, `${root}dist-board/icon.png`);
  pack.push('--icon', 'icon.png');
}
run('npx', pack);
