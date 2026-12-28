// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { InputManager } from '../src/input/manager.ts';

const piece = (id: number, x: number, y: number, angle = 0, glyph = 3) => ({ id, x, y, angle, glyph });

test('a Piece flies its ship and turning it aims', () => {
  const input = new InputManager();
  input.setPieces([piece(1, 400, 800, 90)]);
  input.joinPiece(0, input.pieces.get(1)!);
  input.setPieces([piece(1, 500, 700, 110)]);
  input.update(1 / 60);
  const read = input.read(0)!;
  assert.equal(read.x, 500);
  assert.equal(read.present, true);
  assert.ok(Math.abs(read.aim - (20 * Math.PI) / 180) < 1e-6, 'aim is measured from how it was set down');
});

test('a lifted Piece gets its own seat back under a new contact id', () => {
  const input = new InputManager();
  input.setPieces([piece(1, 400, 800, 0, 3), piece(2, 1400, 800, 0, 4)]);
  input.joinPiece(0, input.pieces.get(1)!);
  input.joinPiece(1, input.pieces.get(2)!);
  input.setPieces([piece(2, 1400, 800, 0, 4)]);
  input.update(1 / 60);
  // One missing frame is a tracking flicker, not a lifted Piece: the ship holds its place.
  assert.equal(input.read(0)!.present, true);
  for (let i = 0; i < 60; i++) input.update(1 / 60);
  assert.equal(input.read(0)!.present, false, 'a longer absence is a lifted Piece');
  input.setPieces([piece(2, 1400, 800, 0, 4), piece(9, 900, 500, 0, 3)]);
  input.update(1 / 60);
  assert.equal(input.seats.get(0)!.contactId, 9);
  assert.equal(input.seats.get(1)!.contactId, 2);
});

test('a returning Piece prefers the arrow it flew before', () => {
  const input = new InputManager();
  assert.equal(input.freeSlot(7, [null, null, 7, null]), 2);
  assert.equal(input.freeSlot(5, [null, null, 7, null]), 0);
});

test('a finger drags a ship without making it jump', () => {
  const input = new InputManager();
  input.join(0, 'touch', { x: 600, y: 900 });
  input.pointerDown('a', 640, 960);
  assert.equal(input.seats.get(0)!.x, 600);
  input.pointerMove('a', 740, 960);
  assert.ok(input.seats.get(0)!.x > 700);
});

test('a queued bomb is delivered once', () => {
  const input = new InputManager();
  input.join(0, 'touch');
  input.queueBomb(0);
  assert.equal(input.read(0)!.bomb, true);
  assert.equal(input.read(0)!.bomb, false);
});

test('a short tracking dropout does not blink the ship out', () => {
  const input = new InputManager();
  input.setPieces([piece(1, 400, 800)]);
  input.joinPiece(0, input.pieces.get(1)!);
  input.setPieces([]);
  for (let i = 0; i < 30; i++) input.update(1 / 60); // half a second gone
  const held = input.read(0)!;
  assert.equal(held.present, true);
  assert.equal(held.x, 400);
  assert.equal(held.y, 800);
  input.setPieces([piece(1, 460, 760)]);
  input.update(1 / 60);
  assert.equal(input.read(0)!.present, true);
  assert.equal(input.read(0)!.x, 460);
});

test('a returning Piece rebinds even when its glyph reads differently', () => {
  const input = new InputManager();
  input.setPieces([piece(1, 400, 800, 0, 3)]);
  input.joinPiece(0, input.pieces.get(1)!);
  input.setPieces([]);
  for (let i = 0; i < 90; i++) input.update(1 / 60); // fully lifted
  input.setPieces([piece(9, 700, 600, 0, 9)]);
  input.update(1 / 60);
  const seat = input.seats.get(0)!;
  assert.equal(seat.contactId, 9);
  assert.equal(seat.glyph, 9);
  assert.equal(input.read(0)!.present, true);
});

test('a Piece at the very edge is clamped into the field', () => {
  const input = new InputManager();
  input.setPieces([piece(1, 2, 1078)]);
  input.joinPiece(0, input.pieces.get(1)!);
  input.update(1 / 60);
  const read = input.read(0)!;
  assert.ok(read.x >= 40 && read.x <= 1920 - 40, `x=${read.x}`);
  assert.ok(read.y >= 60 && read.y <= 1080 - 40, `y=${read.y}`);
});

test('lifting a Piece and setting it back near the same spot drops a bomb, a flicker does not', () => {
  const input = new InputManager();
  input.setPieces([piece(1, 600, 800)]);
  input.joinPiece(0, input.pieces.get(1)!);
  for (let i = 0; i < 60; i++) input.update(1 / 60); // held steady for a second
  input.read(0);
  // A flicker: gone a blink, back where it was.
  input.setPieces([]);
  for (let i = 0; i < 6; i++) input.update(1 / 60);
  input.setPieces([piece(1, 610, 800)]);
  input.update(1 / 60);
  assert.equal(input.read(0)!.bomb, false, 'a flicker is not a lift');
  // A deliberate lift and set-back nearby, under a new contact id.
  input.setPieces([]);
  for (let i = 0; i < 24; i++) input.update(1 / 60);
  input.setPieces([piece(7, 640, 790)]);
  input.update(1 / 60);
  assert.equal(input.read(0)!.bomb, true);
  assert.equal(input.read(0)!.bomb, false, 'the bomb is delivered once');
  // Setting it back far away is moving house, not a bomb.
  input.setPieces([]);
  for (let i = 0; i < 24; i++) input.update(1 / 60);
  input.setPieces([piece(8, 1500, 400)]);
  input.update(1 / 60);
  assert.equal(input.read(0)!.bomb, false);
});

test('a keyboard or gamepad pilot can drop a smart bomb', () => {
  const input = new InputManager();
  input.join(0, 'keys1');
  input.join(1, 'keys2');
  assert.equal(input.keyDown('KeyF', false), true);
  assert.equal(input.keyDown('Slash', false), true);
  assert.equal(input.read(0)!.bomb, true);
  assert.equal(input.read(1)!.bomb, true);
  assert.equal(input.read(0)!.bomb, false);
});
