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
  // Aim eases toward the twist over a few frames instead of snapping.
  for (let i = 0; i < 20; i++) input.update(1 / 60);
  assert.ok(Math.abs(input.read(0)!.aim - (20 * Math.PI) / 180) < 0.01, 'aim settles on how the Piece was set down');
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

test('a lifted arrow set down across the board reclaims its own seat by glyph', () => {
  const input = new InputManager();
  input.setPieces([piece(1, 400, 800, 0, 3), piece(2, 1500, 800, 0, 4)]);
  input.joinPiece(0, input.pieces.get(1)!);
  input.joinPiece(1, input.pieces.get(2)!);
  input.setPieces([piece(2, 1500, 800, 0, 4)]);
  for (let i = 0; i < 90; i++) input.update(1 / 60); // fully lifted
  assert.equal(input.read(0)!.present, false);
  // Set back down well over REBIND_R away: glyph identity, not distance, decides.
  input.setPieces([piece(2, 1500, 800, 0, 4), piece(9, 1700, 250, 0, 3)]);
  input.update(1 / 60);
  const seat = input.seats.get(0)!;
  assert.equal(seat.contactId, 9, 'same seat, new contact');
  assert.equal(seat.glyph, 3, 'the arrow keeps its colour seat');
  assert.equal(input.seats.get(1)!.contactId, 2, 'the other pilot is untouched');
  assert.equal(input.read(0)!.present, true);
});

test('a shadow contact of a seated arrow spawns no second seat', () => {
  const input = new InputManager();
  input.setPieces([piece(1, 400, 800, 0, 3), piece(8, 412, 806, 0, 3)]);
  input.joinPiece(0, input.pieces.get(1)!);
  input.update(1 / 60);
  assert.equal(input.seatByGlyph(3)?.slot, 0);
  assert.equal(input.claimed(8), undefined, 'the duplicate contact stays unclaimed so drop-in skips it');
  assert.equal(input.seats.size, 1);
});

test('a hundred lift and set cycles never lose the seat', () => {
  const input = new InputManager();
  input.setPieces([piece(1, 400, 800, 0, 3), piece(2, 1400, 800, 0, 4)]);
  input.joinPiece(0, input.pieces.get(1)!);
  input.joinPiece(1, input.pieces.get(2)!);
  for (let cycle = 0; cycle < 100; cycle++) {
    input.setPieces([piece(2, 1400, 800, 0, 4)]);
    for (let i = 0; i < 40; i++) input.update(1 / 60); // fully lifted
    const id = 100 + cycle;
    const x = 300 + ((cycle * 137) % 1200);
    const y = 250 + ((cycle * 89) % 600);
    input.setPieces([piece(2, 1400, 800, 0, 4), piece(id, x, y, 0, 3)]);
    input.update(1 / 60);
    assert.equal(input.seats.get(0)?.contactId, id, `cycle ${cycle}: seat 0 reclaimed by its glyph`);
    assert.equal(input.seats.get(1)?.contactId, 2, `cycle ${cycle}: seat 1 untouched`);
  }
});

test('random contact chaos never duplicates a seat', () => {
  const input = new InputManager();
  let s = 123456789;
  const rand = () => {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let slot = 0; slot < 2; slot++) {
    input.setPieces([piece(10 + slot, 400 + slot * 800, 800, 0, 3 + slot)]);
  }
  input.setPieces([piece(10, 400, 800, 0, 3), piece(11, 1200, 800, 0, 4)]);
  input.joinPiece(0, input.pieces.get(10)!);
  input.joinPiece(1, input.pieces.get(11)!);
  for (let frame = 0; frame < 3000; frame++) {
    const pieces = [];
    for (let id = 10; id < 16; id++) {
      if (rand() < 0.55) pieces.push(piece(id, rand() * 1900, 100 + rand() * 900, rand() * 360, 3 + (id % 3)));
    }
    input.setPieces(pieces);
    input.update(1 / 60);
    const contacts = [...input.seats.values()].filter((x) => x.contactId !== null).map((x) => x.contactId);
    assert.equal(new Set(contacts).size, contacts.length, `frame ${frame}: two seats claim one contact`);
    assert.ok(input.seats.size <= 4, `frame ${frame}: more seats than pilots`);
  }
});

test("one pilot's arrow landing near another's old spot does not steal the seat", () => {
  const input = new InputManager();
  input.setPieces([piece(1, 400, 800, 0, 3), piece(2, 1400, 800, 0, 4)]);
  input.joinPiece(0, input.pieces.get(1)!);
  input.joinPiece(1, input.pieces.get(2)!);
  input.setPieces([piece(2, 1400, 800, 0, 4)]);
  for (let i = 0; i < 90; i++) input.update(1 / 60); // pilot 0 fully lifted
  // Pilot 1's arrow (glyph 4) is set down near pilot 0's old spot under a new contact.
  input.setPieces([piece(2, 1400, 800, 0, 4), piece(7, 450, 820, 0, 4)]);
  input.update(1 / 60);
  assert.notEqual(input.seats.get(0)!.contactId, 7, 'seat 0 never binds another pilot\'s arrow');
  assert.equal(input.read(0)!.present, false);
  assert.equal(input.seats.get(1)!.contactId, 2);
});
