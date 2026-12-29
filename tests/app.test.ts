// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Screen flow with real input and rules, and stand-ins for drawing and sound.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { App } from '../src/app/app.ts';
import type { Audio } from '../src/audio/audio.ts';
import { newCampaign, parseCampaign } from '../src/core/campaign.ts';
import { UPGRADES } from '../src/core/upgrades.ts';
import { InputManager } from '../src/input/manager.ts';
import type { Renderer } from '../src/render/renderer.ts';

const piece = (id: number, x: number, y: number, glyph = 3) => ({ id, x, y, angle: 0, glyph });
const silent = new Proxy({}, { get: () => () => {} }) as unknown as Audio;
const blank = { fx: { clear() {}, update() {} }, handle() {}, draw() {} } as unknown as Renderer;

function make() {
  const input = new InputManager();
  const saved: string[] = [];
  const app = new App(input, blank, silent, null, (t) => saved.push(t));
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) app.frame(1 / 60);
  };
  const click = (x: number, y: number) => {
    input.mouseDown(x, y, 0);
    app.frame(1 / 60);
  };
  return { app, input, saved, run, click };
}

/** A mission in progress with one arrow flying at the given spot. */
function flying(x: number, y: number) {
  const t = make();
  t.app.demo(1, 0);
  (t.app as unknown as { bots: number }).bots = 0;
  t.input.reset();
  t.input.setPieces([piece(1, x, y)]);
  t.input.joinPiece(0, t.input.pieces.get(1)!);
  t.run(0.5);
  t.app.world!.ships.forEach((s) => (s.invuln = 1e9));
  return t;
}

test('a new arrow can join while another pilot has lifted theirs', () => {
  const { input, run } = flying(400, 800);
  input.setPieces([piece(2, 1400, 800, 4)]);
  run(2);
  assert.equal(input.claimed(2)?.slot, 1);
});

test('a new arrow joins even when tracking flickers while it is set down', () => {
  const { input, run } = flying(400, 800);
  input.setPieces([piece(2, 1400, 800, 4)]);
  run(0.6);
  input.setPieces([]);
  run(0.4);
  input.setPieces([piece(2, 1400, 800, 4)]);
  run(0.8);
  assert.equal(input.claimed(2)?.slot, 1);
});

test('a Piece settling on a pad through a flicker still claims it', () => {
  const { input, run, click } = make();
  click(960, 632);
  run(0.1);
  assert.equal((input as unknown as { seats: Map<number, unknown> }).seats.size, 0);
  input.setPieces([piece(5, 240, 510)]);
  run(0.2);
  input.setPieces([]);
  run(0.3);
  input.setPieces([piece(5, 240, 510)]);
  run(0.3);
  assert.equal(input.claimed(5)?.slot, 0);
});

test('an arrow lying under Resume does not press it when the console menu closes', () => {
  const { app, input, run } = flying(960, 460);
  app.systemPause();
  input.setPieces([]);
  run(0.5);
  input.setPieces([piece(1, 960, 460)]);
  run(2);
  assert.equal(app.screen, 'paused');
  input.setPieces([piece(1, 200, 900)]);
  run(0.2);
  input.setPieces([piece(1, 960, 460)]);
  run(1.2);
  assert.equal(app.screen, 'play', 'moving it there on purpose still works');
});

test('clicking a second pad with the mouse moves its pilot instead of adding one it cannot fly', () => {
  const { app, input, run, click } = make();
  click(960, 632);
  run(0.1);
  assert.equal(app.screen, 'lobby');
  click(240, 510);
  click(1200, 510);
  assert.deepEqual([...input.seats.values()].map((s) => [s.slot, s.source]), [[2, 'mouse']]);
});

test('a huge frame gap cannot spiral: simulation time is capped per frame', () => {
  const { app } = flying(960, 900);
  const before = app.world!.time;
  app.frame(30);
  app.frame(30);
  const advanced = app.world!.time - before;
  assert.ok(advanced > 0 && advanced < 1, `advanced ${advanced.toFixed(2)}s of sim for 60s of wall time`);
});

test('fifty system pause cycles keep every seat', () => {
  const { app, input, run } = flying(400, 800);
  for (let i = 0; i < 50; i++) {
    app.systemPause();
    run(0.2);
    app.systemResume();
    run(0.2);
  }
  assert.equal(input.claimed(1)?.slot, 0, 'the arrow still owns its seat after 50 pause cycles');
  assert.equal(app.screen, 'paused', 'the game waits on the pause menu, like the real return flow');
  (app as unknown as { pauseResult(r: { action: string }): void }).pauseResult({ action: 'resume' });
  run(1);
  assert.equal(app.screen, 'play');
});

test('the wheel turns the mouse pilot within the same limits as a Piece', () => {
  const input = new InputManager();
  input.join(0, 'mouse');
  input.wheel(20);
  assert.ok(Math.abs(input.seats.get(0)!.aim - 0.05) < 1e-9);
  for (let i = 0; i < 40; i++) input.wheel(100);
  // Forty hard flicks spin past a full turn: aim wraps the circle instead of
  // stopping at the old 0.8 radian cone.
  assert.ok(Math.abs(input.seats.get(0)!.aim - (0.05 + 40 * 0.15 - Math.PI * 2)) < 1e-6, 'wheel aim wraps through 360 degrees');
});

test('leaving the preview gives the player their own campaign back', () => {
  const { app, saved } = make();
  const own = newCampaign();
  own.level = 2;
  app.setCampaign(own);
  app.demo(2, Number.NaN);
  const act = (app as unknown as { activate(id: string): void }).activate.bind(app);
  act('title');
  act('shake');
  assert.equal(app.campaign, own);
  assert.equal(parseCampaign(saved.at(-1)).level, 2);
});

test('the music follows the mission and hands over to the boss', () => {
  const { app } = flying(400, 800);
  const tune = () => (app as unknown as { tune(): string | null }).tune();
  app.screen = 'title';
  assert.equal(tune(), 'title');
  app.screen = 'play';
  assert.equal(tune(), 'coast');
  app.world!.bossWarning = 2;
  assert.equal(tune(), 'boss');
  app.world!.status = 'failed';
  assert.equal(tune(), null);
});

test('a fully upgraded pilot does not hold up the next mission', () => {
  const { app, input, run } = flying(400, 800);
  input.setPieces([piece(1, 400, 800), piece(2, 1400, 800, 4)]);
  run(2);
  const full = app.campaign.arrows[1].loadout;
  for (const key of Object.keys(UPGRADES) as (keyof typeof UPGRADES)[]) full[key] = UPGRADES[key].max;
  app.world!.ship(1)!.loadout = { ...full };
  app.world!.status = 'cleared';
  run(2);
  assert.equal(app.screen, 'hangar');
  (app as unknown as { pick(slot: number, key: string): void }).pick(0, (app as unknown as { offers: Map<number, string[]> }).offers.get(0)![0]);
  run(3.5); // the hangar counts down three visible seconds before launching
  assert.equal(app.screen, 'intro');
});
