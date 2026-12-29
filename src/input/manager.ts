// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Turns Pieces, fingers, mouse, keyboards and gamepads into up to four pilots.
import { H, MAX_AIM, MAX_PLAYERS, W, wrapAngle } from '../core/const.ts';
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
  /** Last tracked Piece angle (degrees), and the angle when it was lifted. */
  lastAngle: number;
  liftAngle: number;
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
  /** Lift-and-set-back bomb window in seconds (settings pick 0.3 / 0.55 / 0.8). */
  bombGestureMax = 0.55;
  /** Assist mode passthrough for every seat. */
  assist = false;
  /** Aim transforms for non-Piece seats (settings). */
  invertAim = false;
  aimSens = 1;
  /** Touch drag gain multiplier. */
  fingerGain = 1.15;
  /** Gamepad stick deadzone. */
  padDeadVal = 0.18;
  /** WASD bomb key override. */
  bombKey1: string | null = null;
  /** Left-hand mouse: left button bombs, right button interacts. */
  mouseSwap = false;
  /** Gamepad list provider; tests substitute fakes. */
  pads = (): Gamepad[] => (typeof navigator !== 'undefined' && navigator.getGamepads ? (navigator.getGamepads() as Gamepad[]) : []);
  /** Contacts lost this session: the flicker counter for the debug line. */
  liftCount = 0;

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
      lastAngle: 0,
      liftAngle: 0,
      ...extra,
    };
    this.seats.set(slot, seat);
    return seat;
  }

  joinPiece(slot: number, piece: Piece): Seat {
    const x = clamp(piece.x, 40, W - 40);
    const y = clamp(piece.y, 60, H - 40);
    return this.join(slot, 'piece', { contactId: piece.id, glyph: piece.glyph, angle0: piece.angle, x, y, liftX: x, liftY: y, lastAngle: piece.angle, liftAngle: piece.angle });
  }

  leave(slot: number): void {
    this.seats.delete(slot);
  }

  reset(): void {
    this.seats.clear();
  }

  /** The input source holding a slot, for bot take-over decisions. */
  sourceOf(slot: number): Source | undefined {
    return this.seats.get(slot)?.source;
  }

  claimedSlot(slot: number): boolean {
    return this.seats.has(slot);
  }

  /** The seat a physical arrow (by glyph) belongs to, whatever contact it currently has. */
  seatByGlyph(glyph: number): Seat | undefined {
    for (const seat of this.seats.values()) if (seat.source === 'piece' && seat.glyph === glyph) return seat;
    return undefined;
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
      s.x = clamp(s.x + (x - p.x) * this.fingerGain, 40, W - 40);
      s.y = clamp(s.y + (y - p.y) * this.fingerGain, 60, H - 40);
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
    const bombButton = this.mouseSwap ? 0 : 2;
    if (button === bombButton) this.queueBombFor(this.seatFor('mouse'));
    else if (button === 0 || button === 2) this.taps.push({ x, y, mouse: true });
  }

  /** The wheel turns the mouse pilot's arrow, standing in for turning a Piece. */
  wheel(delta: number): void {
    const seat = this.seatFor('mouse');
    if (seat) seat.aim = wrapAngle(seat.aim + clamp(delta * 0.0025, -0.15, 0.15));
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
      const bombCode = device === 'keys1' && this.bombKey1 ? this.bombKey1 : KEYS[device].bomb;
      if (bombCode !== code) continue;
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

  isDown(code: string): boolean {
    return this.keys.has(code);
  }

  /** Rumble a seat's gamepad, when it has one. */
  rumbleSlot(slot: number, durationMs: number, strong: number, weak: number): void {
    const seat = this.seats.get(slot);
    if (!seat || seat.source !== 'pad') return;
    const pad = this.pads().find((p) => p && p.index === seat.padIndex);
    const actuator = (pad as Gamepad & { vibrationActuator?: { playEffect(t: string, p: object): Promise<string> } } | undefined)?.vibrationActuator;
    try {
      void actuator?.playEffect('dual-rumble', { duration: durationMs, startDelay: 0, strongMagnitude: strong, weakMagnitude: weak });
    } catch {
      // Rumble is a garnish; a pad without actuators just stays quiet.
    }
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
    const list = this.pads();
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
      // An arrow that returns after a lift wearing a different glyph is not this seat's arrow.
      else if (p && p.glyph !== seat.glyph && seat.rawGone > 0) seat.contactId = null;
    }

    // A returning arrow finds its own seat by glyph first: the physical arrow is the
    // identity, wherever on the board it was set down. Distance matching below is
    // only a fallback for a misread glyph, and must never steal an arrow whose
    // glyph belongs to another seat.
    for (const p of this.pieces.values()) {
      if (this.claimed(p.id)) continue;
      const seat = this.seatByGlyph(p.glyph);
      if (!seat) continue;
      if (seat.contactId !== null && this.pieces.has(seat.contactId)) continue;
      seat.contactId = p.id;
      seat.angle0 = p.angle - (seat.aim * 180) / Math.PI;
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
        // Never bind a distance fallback to an arrow that owns a different seat.
        if (this.seatByGlyph(p.glyph)) continue;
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
          // Twisting the Piece a quarter-turn while lifted counts too.
          const nearLift = Math.hypot(p.x - seat.liftX, p.y - seat.liftY) < 170;
          const twisted = Math.abs(wrap(p.angle - seat.liftAngle)) > 80;
          if (seat.rawGone >= 0.25 && seat.rawGone <= 1.2 && nearLift && (twisted || seat.rawGone <= this.bombGestureMax)) {
            seat.bomb = true;
          }
          seat.rawGone = 0;
          seat.gone = 0;
          seat.lastAngle = p.angle;
          seat.x = clamp(p.x, 40, W - 40);
          seat.y = clamp(p.y, 60, H - 40);
          // Turning the arrow rotates the jet through the full 360 degrees:
          // the Piece angle maps one-to-one onto the aim circle. A two-degree
          // deadband around straight-up holds steady flight, and the angle
          // eases the short way round so a trembling hand does not whip the guns.
          const targetAim = (wrap(p.angle - seat.angle0) * Math.PI) / 180;
          const settled = Math.abs(targetAim) < 0.035 ? 0 : targetAim;
          seat.aim = wrapAngle(seat.aim + wrapAngle(settled - seat.aim) * 0.55);
        } else {
          if (seat.rawGone === 0) {
            seat.liftX = seat.x;
            seat.liftY = seat.y;
            seat.liftAngle = seat.lastAngle;
            this.liftCount++;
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
        seat.aim = wrapAngle(seat.aim + turn * 3.4 * dt);
      } else if (seat.source === 'pad') {
        const pad = pads.get(seat.padIndex);
        if (!pad) continue;
        const dead = (v: number) => (Math.abs(v) < this.padDeadVal ? 0 : v);
        seat.x = clamp(seat.x + dead(pad.axes[0] ?? 0) * 820 * dt, 40, W - 40);
        seat.y = clamp(seat.y + dead(pad.axes[1] ?? 0) * 820 * dt, 60, H - 40);
        seat.aim = wrapAngle(dead(pad.axes[2] ?? 0) * MAX_AIM);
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
    const piece = s.source === 'piece';
    const aim = piece ? s.aim : s.aim * this.aimSens * (this.invertAim ? -1 : 1);
    return {
      present: this.present(s), x: s.x, y: s.y, aim, bomb, piece,
      aimLimit: undefined,
      bombMax: this.bombGestureMax,
      assist: this.assist,
    };
  }
}
