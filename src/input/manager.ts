// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Turns Pieces, fingers, mouse, keyboards and gamepads into up to four pilots.
import { H, MAX_AIM, MAX_PLAYERS, W } from '../core/const.ts';
import { clamp } from '../core/rng.ts';
import type { PilotInput } from '../core/types.ts';

export type Source = 'piece' | 'touch' | 'mouse' | 'keys1' | 'keys2' | 'pad';

export interface Seat {
  slot: number;
  source: Source;
  x: number;
  y: number;
  aim: number;
  bomb: boolean;
  contactId: number | null;
  glyph: number | null;
  angle0: number;
  padIndex: number;
  pointer: string | null;
  /** Seconds since this seat's Piece was last actually tracked. */
  gone: number;
  /** Seconds since the Piece vanished, measured on raw contacts for the bomb gesture. */
  rawGone: number;
  liftX: number;
  liftY: number;
}

/** How long a tracked Piece may vanish (a flicker while sliding or turning it) before the ship counts as lifted. */
export const PIECE_GRACE = 0.8;
/** Furthest a returning Piece may be set down from its ship and still reclaim the seat. */
export const REBIND_R = 900;

export interface Piece {
  id: number;
  x: number;
  y: number;
  /** Degrees. */
  angle: number;
  glyph: number;
  age: number;
}

export interface Tap {
  x: number;
  y: number;
  mouse: boolean;
}

export interface Nav {
  type: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'pause';
  device: 'keys1' | 'keys2' | 'pad';
  padIndex: number;
}

const KEYS = {
  keys1: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', ok: 'Space', aimL: 'KeyQ', aimR: 'KeyE', bomb: 'KeyF' },
  keys2: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', ok: 'Enter', aimL: 'Comma', aimR: 'Period', bomb: 'Slash' },
} as const;

const wrap = (deg: number): number => ((((deg + 180) % 360) + 360) % 360) - 180;

export class InputManager {
  seats = new Map<number, Seat>();
  pieces = new Map<number, Piece>();
  private pointers = new Map<string, { x: number; y: number }>();
  private mouse = { x: W / 2, y: H - 200 };
  private keys = new Set<string>();
  private taps: Tap[] = [];
  private navs: Nav[] = [];
  private padPrev = new Map<number, boolean[]>();

  seatFor(source: Source, padIndex = -1): Seat | undefined {
    for (const s of this.seats.values()) if (s.source === source && (source !== 'pad' || s.padIndex === padIndex)) return s;
    return undefined;
  }

  freeSlot(preferGlyph: number | null = null, remembered: (number | null)[] = []): number | null {
    if (preferGlyph !== null) {
      const i = remembered.findIndex((g, slot) => g === preferGlyph && !this.seats.has(slot));
      if (i >= 0) return i;
    }
    for (let i = 0; i < MAX_PLAYERS; i++) if (!this.seats.has(i)) return i;
    return null;
  }

  join(slot: number, source: Source, extra: Partial<Seat> = {}): Seat {
    const seat: Seat = {
      slot,
      source,
      x: (W / 5) * (slot + 1),
      y: H - 220,
      aim: 0,
      bomb: false,
      contactId: null,
      glyph: null,
      angle0: 0,
      padIndex: -1,
      pointer: null,
      gone: 0,
      rawGone: 0,
      liftX: (W / 5) * (slot + 1),
      liftY: H - 220,
      ...extra,
    };
    this.seats.set(slot, seat);
    return seat;
  }

  joinPiece(slot: number, piece: Piece): Seat {
    const x = clamp(piece.x, 40, W - 40);
    const y = clamp(piece.y, 60, H - 40);
    return this.join(slot, 'piece', { contactId: piece.id, glyph: piece.glyph, angle0: piece.angle, x, y, liftX: x, liftY: y });
  }

  leave(slot: number): void {
    this.seats.delete(slot);
  }

  reset(): void {
    this.seats.clear();
  }

  claimed(contactId: number): Seat | undefined {
    for (const s of this.seats.values()) if (s.contactId === contactId) return s;
    return undefined;
  }

  // ------------------------------------------------------------ raw events

  setPieces(list: Omit<Piece, 'age'>[]): void {
    const next = new Map<number, Piece>();
    for (const p of list) next.set(p.id, { ...p, age: this.pieces.get(p.id)?.age ?? 0 });
    this.pieces = next;
  }

  pointerDown(id: string, x: number, y: number): void {
    this.pointers.set(id, { x, y });
    this.taps.push({ x, y, mouse: false });
    // A finger takes hold of the nearest finger-flown ship and drags it without jumping.
    let best: Seat | null = null;
    let bd = Infinity;
    for (const s of this.seats.values()) {
      if (s.source !== 'touch' || s.pointer) continue;
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    const lone = [...this.seats.values()].filter((s) => s.source === 'touch').length === 1;
    if (best && (bd < 340 || lone)) best.pointer = id;
  }

  pointerMove(id: string, x: number, y: number): void {
    const p = this.pointers.get(id);
    if (!p) return;
    for (const s of this.seats.values()) {
      if (s.pointer !== id) continue;
      s.x = clamp(s.x + (x - p.x) * 1.15, 40, W - 40);
      s.y = clamp(s.y + (y - p.y) * 1.15, 60, H - 40);
    }
    p.x = x;
    p.y = y;
  }

  pointerUp(id: string): void {
    this.pointers.delete(id);
    for (const s of this.seats.values()) if (s.pointer === id) s.pointer = null;
  }

  mouseMove(x: number, y: number): void {
    this.mouse = { x, y };
  }

  mouseDown(x: number, y: number, button: number): void {
    this.mouse = { x, y };
    if (button === 2) this.queueBombFor(this.seatFor('mouse'));
    else this.taps.push({ x, y, mouse: true });
  }

  /** The wheel turns the mouse pilot's arrow, standing in for turning a Piece. */
  wheel(delta: number): void {
    const seat = this.seatFor('mouse');
    if (seat) seat.aim = clamp(seat.aim + clamp(delta * 0.0025, -0.15, 0.15), -MAX_AIM, MAX_AIM);
  }

  keyDown(code: string, repeat: boolean): boolean {
    this.keys.add(code);
    let used = false;
    for (const device of ['keys1', 'keys2'] as const) {
      const map = KEYS[device];
      for (const type of ['up', 'down', 'left', 'right', 'ok'] as const) {
        if (map[type] !== code) continue;
        used = true;
        if (!repeat) this.navs.push({ type, device, padIndex: -1 });
      }
    }
    for (const device of ['keys1', 'keys2'] as const) {
      if (KEYS[device].bomb !== code) continue;
      used = true;
      if (!repeat) this.queueBombFor(this.seatFor(device));
    }
    if (code === 'Escape' && !repeat) this.navs.push({ type: 'back', device: 'keys1', padIndex: -1 });
    if (code === 'KeyP' && !repeat) this.navs.push({ type: 'pause', device: 'keys1', padIndex: -1 });
    return used;
  }

  keyUp(code: string): void {
    this.keys.delete(code);
  }

  releaseAll(): void {
    this.keys.clear();
    this.pointers.clear();
    for (const s of this.seats.values()) s.pointer = null;
  }

  queueBomb(slot: number): void {
    this.queueBombFor(this.seats.get(slot));
  }

  private queueBombFor(seat: Seat | undefined): void {
    if (seat) seat.bomb = true;
  }

  takeTaps(): Tap[] {
    return this.taps.splice(0);
  }

  takeNav(): Nav[] {
    return this.navs.splice(0);
  }

  // ------------------------------------------------------------ per frame

  private pollPads(): Map<number, Gamepad> {
    const out = new Map<number, Gamepad>();
    const list = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of list) {
      if (!pad || !pad.connected) continue;
      out.set(pad.index, pad);
      const prev = this.padPrev.get(pad.index) ?? [];
      const x = pad.axes[0] ?? 0;
      const y = pad.axes[1] ?? 0;
      const now = [
        !!pad.buttons[0]?.pressed,
        !!pad.buttons[1]?.pressed,
        !!pad.buttons[9]?.pressed,
        !!pad.buttons[12]?.pressed || y < -0.6,
        !!pad.buttons[13]?.pressed || y > 0.6,
        !!pad.buttons[14]?.pressed || x < -0.6,
        !!pad.buttons[15]?.pressed || x > 0.6,
        !!pad.buttons[2]?.pressed,
      ];
      if (now[7] && !prev[7]) this.queueBombFor(this.seatFor('pad', pad.index));
      (['ok', 'back', 'pause', 'up', 'down', 'left', 'right'] as const).forEach((type, i) => {
        if (now[i] && !prev[i]) this.navs.push({ type, device: 'pad', padIndex: pad.index });
      });
      this.padPrev.set(pad.index, now);
    }
    return out;
  }

  update(dt: number): void {
    for (const p of this.pieces.values()) p.age += dt;
    const pads = this.pollPads();

    // A tracker may hand a lifted arrow's contact id to a different arrow somewhere else.
    for (const seat of this.seats.values()) {
      if (seat.source !== 'piece' || seat.contactId === null) continue;
      const p = this.pieces.get(seat.contactId);
      if (p && p.glyph !== seat.glyph && Math.hypot(p.x - seat.x, p.y - seat.y) > REBIND_R) seat.contactId = null;
    }

    // A lifted arrow that comes back (the tracker gives it a new contact) finds its own seat.
    // The glyph a Piece reads as can change while it slides or turns, so distance leads and
    // a matching glyph only breaks ties; the seat adopts whatever glyph it returns with.
    for (const seat of this.seats.values()) {
      if (seat.source !== 'piece' || (seat.contactId !== null && this.pieces.has(seat.contactId))) continue;
      let best: Piece | null = null;
      let bd = Infinity;
      for (const p of this.pieces.values()) {
        if (this.claimed(p.id)) continue;
        const d = Math.hypot(p.x - seat.x, p.y - seat.y);
        if (d > REBIND_R) continue;
        const score = d + (p.glyph === seat.glyph ? 0 : 400);
        if (score < bd) {
          bd = score;
          best = p;
        }
      }
      if (best) {
        seat.contactId = best.id;
        seat.glyph = best.glyph;
        seat.angle0 = best.angle - (seat.aim * 180) / Math.PI;
      }
    }

    for (const seat of this.seats.values()) {
      if (seat.source === 'piece') {
        const p = seat.contactId !== null ? this.pieces.get(seat.contactId) : undefined;
        if (p) {
          // Back after a vanish: lifting a Piece and setting it straight back down nearby
          // is the bomb gesture. A blink of the tracker is too quick to count.
          if (seat.rawGone >= 0.25 && seat.rawGone <= 1.2 && Math.hypot(p.x - seat.liftX, p.y - seat.liftY) < 170) {
            seat.bomb = true;
          }
          seat.rawGone = 0;
          seat.gone = 0;
          seat.x = clamp(p.x, 40, W - 40);
          seat.y = clamp(p.y, 60, H - 40);
          seat.aim = clamp((wrap(p.angle - seat.angle0) * Math.PI) / 180, -MAX_AIM, MAX_AIM);
        } else {
          if (seat.rawGone === 0) {
            seat.liftX = seat.x;
            seat.liftY = seat.y;
          }
          seat.rawGone += dt;
          seat.gone += dt;
        }
      } else if (seat.source === 'mouse') {
        seat.x = this.mouse.x;
        seat.y = this.mouse.y;
      } else if (seat.source === 'keys1' || seat.source === 'keys2') {
        const map = KEYS[seat.source];
        const dx = (this.keys.has(map.right) ? 1 : 0) - (this.keys.has(map.left) ? 1 : 0);
        const dy = (this.keys.has(map.down) ? 1 : 0) - (this.keys.has(map.up) ? 1 : 0);
        const speed = 760 / (dx && dy ? Math.SQRT2 : 1);
        seat.x = clamp(seat.x + dx * speed * dt, 40, W - 40);
        seat.y = clamp(seat.y + dy * speed * dt, 60, H - 40);
        const turn = (this.keys.has(map.aimR) ? 1 : 0) - (this.keys.has(map.aimL) ? 1 : 0);
        seat.aim = clamp(seat.aim + turn * 1.8 * dt, -MAX_AIM, MAX_AIM);
      } else if (seat.source === 'pad') {
        const pad = pads.get(seat.padIndex);
        if (!pad) continue;
        const dead = (v: number) => (Math.abs(v) < 0.18 ? 0 : v);
        seat.x = clamp(seat.x + dead(pad.axes[0] ?? 0) * 820 * dt, 40, W - 40);
        seat.y = clamp(seat.y + dead(pad.axes[1] ?? 0) * 820 * dt, 60, H - 40);
        seat.aim = dead(pad.axes[2] ?? 0) * MAX_AIM;
      }
    }
  }

  present(seat: Seat): boolean {
    // A Piece seat stays present through a short tracking dropout and holds its last place,
    // so ships do not blink out while their Piece is being slid or turned.
    if (seat.source === 'piece') return seat.contactId !== null && (this.pieces.has(seat.contactId) || seat.gone < PIECE_GRACE);
    return true;
  }

  /** Reads one pilot for one simulation step. A queued bomb is delivered once. */
  read(slot: number): PilotInput | undefined {
    const s = this.seats.get(slot);
    if (!s) return undefined;
    const bomb = s.bomb;
    s.bomb = false;
    return { present: this.present(s), x: s.x, y: s.y, aim: s.aim, bomb, piece: s.source === 'piece' };
  }
}
