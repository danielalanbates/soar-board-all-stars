// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import { GRAB_R, H, MAX_AIM, PARK_AFTER, SHIP_HIT_R, W } from './const.ts';
import { bossHealth, coreArmored, makeBoss, updateBoss } from './bosses.ts';
import { makeEnemy, SPECS, updateEnemy } from './enemies.ts';
import { LEVELS } from './levels.ts';
import { clamp, makeRng, range } from './rng.ts';
import type { Rng } from './rng.ts';
import type {
  Beam, Boss, BossPart, Bullet, Enemy, Hostile, Laser, LevelDef, Participant, Pickup, PickupKind, PilotInput, Ship, SimEvent, UpgradeKey, Wave,
} from './types.ts';
import { applyUpgrade, canUpgrade, CANNON_DAMAGE, CANNON_PATTERNS, droneOffsets, maxHull, UPGRADE_KEYS, upgradeCount } from './upgrades.ts';

const BOMB_DAMAGE = 45;

export class World {
  readonly level: LevelDef;
  readonly levelIndex: number;
  readonly rng: Rng;
  ships: Ship[] = [];
  bullets: Bullet[] = [];
  hostiles: Hostile[] = [];
  enemies: Enemy[] = [];
  pickups: Pickup[] = [];
  lasers: Laser[] = [];
  beams: Beam[] = [];
  boss: Boss | null = null;
  events: SimEvent[] = [];
  time = 0;
  reserves: number;
  status: 'playing' | 'cleared' | 'failed' = 'playing';
  bossWarning = 0;
  /** Seconds left of the victory explosions before the level counts as cleared. */
  outro = 0;
  flash = 0;
  nextId = 1;
  private waveIndex = 0;
  /** Position in the wave list. It runs ahead while the sky is empty. */
  private clock = 0;
  private queue: { at: number; spawn: () => void }[] = [];
  private quiet = 0;
  private bossSpawned = false;
  private supplyCount = 0;
  private bossSupply = 14;

  constructor(levelIndex: number, participants: Participant[], seed = 1) {
    this.levelIndex = levelIndex;
    this.level = LEVELS[levelIndex];
    this.rng = makeRng(seed + levelIndex * 7919);
    for (const p of participants) this.addShip(p);
    this.reserves = 3 + 3 * participants.length;
  }

  get playerCount(): number {
    return Math.max(1, this.ships.length);
  }

  addShip(p: Participant): Ship {
    const x = (W / 5) * (p.slot + 1);
    const ship: Ship = {
      slot: p.slot,
      x,
      y: H - 200,
      vx: 0,
      aim: 0,
      loadout: { ...p.loadout },
      hull: maxHull(p.loadout),
      shield: p.loadout.shield,
      shieldTimer: 0,
      alive: true,
      respawn: 0,
      invuln: 2.5 + 0.35 * p.loadout.veteran,
      present: true,
      absent: 0,
      liftX: x,
      liftY: H - 200,
      warp: 0,
      fireCd: 0,
      missileCd: 1,
      droneCd: 0.4,
      tailCd: 0.3,
      novaCd: 3,
      beamCd: 0.6,
      flareCd: 0.5,
      regenTimer: 0,
      score: p.score,
      kills: 0,
    };
    this.ships.push(ship);
    this.ships.sort((a, b) => a.slot - b.slot);
    return ship;
  }

  ship(slot: number): Ship | undefined {
    return this.ships.find((s) => s.slot === slot);
  }

  /** A ship that can currently be shot at. */
  private inPlay(s: Ship): boolean {
    return s.alive && s.absent < PARK_AFTER;
  }

  nearestShip(x: number, y: number): Ship | null {
    let best: Ship | null = null;
    let bd = Infinity;
    for (const s of this.ships) {
      if (!this.inPlay(s)) continue;
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  }

  fire(x: number, y: number, angle: number, speed: number, kind: Hostile['kind']): void {
    const r = kind === 'orb' ? 11 : kind === 'rocket' ? 13 : kind === 'flak' ? 14 : 8;
    this.hostiles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r, kind, life: 9 });
  }

  aimed(x: number, y: number, target: { x: number; y: number }, speed: number, kind: Hostile['kind'], spread = 0): void {
    this.fire(x, y, Math.atan2(target.y - y, target.x - x) + spread, speed, kind);
  }

  dropBomb(x: number, y: number): void {
    this.hostiles.push({ x, y, vx: 0, vy: 130, r: 16, kind: 'bomb', life: range(this.rng, 1.7, 2.6) });
    this.events.push({ t: 'bombDrop', x, y });
  }

  addLaser(x: number, y: number, angle: number, sweep: number, warn: number, active: number): void {
    this.lasers.push({ x, y, angle, sweep, width: 34, warn, active });
    this.events.push({ t: 'laserCharge', x, y });
  }

  launchDrone(x: number, y: number, i: number): void {
    const e = makeEnemy(this, 'drone', x, y);
    e.mode = 'path';
    e.dur = 5;
    const side = i % 2 === 0 ? -1 : 1;
    const target = this.nearestShip(x, y);
    const tx = target ? target.x : W / 2;
    e.path = [x, y, x + side * 420, y + 260, tx - side * 300, H * 0.8, tx + side * 200, H + 120];
    this.enemies.push(e);
  }

  launchScout(x: number, y: number): void {
    const e = makeEnemy(this, 'scout', x, y);
    e.mode = 'path';
    e.dur = 6;
    const dir = x < W / 2 ? 1 : -1;
    e.path = [x, y, x + dir * 800, y - 40, W / 2, H * 0.95, x + dir * (W + 200), y + 200];
    this.enemies.push(e);
  }

  launchMissile(x: number, y: number): void {
    const e = makeEnemy(this, 'missile', x, y);
    e.mode = 'home';
    e.vx = 0;
    e.vy = 260;
    this.enemies.push(e);
    this.events.push({ t: 'rocket', x, y });
  }

  dropCrate(x: number, y: number): void {
    const hurt = this.ships.some((s) => s.alive && s.hull < maxHull(s.loadout));
    // A Bounty pilot fattens the drop: extra crates ride along with the usual one.
    const extras = this.ships.reduce((n, s) => n + Math.floor(s.loadout.bounty / 5), 0);
    for (let i = 0; i <= extras; i++) {
      this.spawnPickup(hurt && this.rng() < 0.2 ? 'repair' : this.randomUpgradeKind(), x + (i === 0 ? 0 : i % 2 ? 46 : -46), y);
    }
    this.events.push({ t: 'crateDrop', x, y });
  }

  spawnPickup(kind: PickupKind, x: number, y: number): void {
    this.pickups.push({ kind, x, y, vx: range(this.rng, -30, 30), vy: -60, t: 0 });
  }

  private randomUpgrade(ships: Ship[]): UpgradeKey | null {
    const open = UPGRADE_KEYS.filter((k) => ships.some((s) => canUpgrade(s.loadout, k)));
    // Cannons matter most, so they turn up more often.
    if (open.includes('cannon') && this.rng() < 0.25) return 'cannon';
    return open.length ? open[Math.floor(this.rng() * open.length)] : null;
  }

  private randomUpgradeKind(): PickupKind {
    return this.randomUpgrade(this.ships) ?? 'repair';
  }

  // ---------------------------------------------------------------- waves

  private scaled(count: number): number {
    return Math.round(count * (1 + 0.22 * (this.playerCount - 1)));
  }

  private startWave(w: Wave): void {
    const rng = this.rng;
    switch (w.type) {
      case 'stream': {
        const n = this.scaled(w.count);
        for (let i = 0; i < n; i++) {
          const side = w.from === 'both' ? (i % 2 === 0 ? 'left' : 'right') : w.from;
          this.queue.push({
            at: this.time + i * w.gap,
            spawn: () => {
              let e: Enemy;
              if (side === 'top') {
                const x = 260 + ((i % 6) * (W - 520)) / 5;
                e = makeEnemy(this, w.kind, x, -60);
                e.mode = 'sine';
                e.vy = w.kind === 'jet' ? 340 : 190;
              } else {
                const d = side === 'left' ? 1 : -1;
                const x0 = side === 'left' ? -80 : W + 80;
                e = makeEnemy(this, w.kind, x0, 90);
                e.mode = 'path';
                e.dur = w.kind === 'jet' ? 4 : w.kind === 'drone' ? 5 : 6;
                e.path = [x0, 90, x0 + d * 900, 60, x0 + d * 620, H * 0.92, x0 + d * (W + 260), H * 0.25];
              }
              this.enemies.push(e);
            },
          });
        }
        break;
      }
      case 'formation': {
        const cols = Math.min(12, this.scaled(w.cols));
        for (let r = 0; r < w.rows; r++) {
          for (let c = 0; c < cols; c++) {
            const i = r * cols + c;
            this.queue.push({
              at: this.time + i * 0.09,
              spawn: () => {
                const spacing = Math.min(170, (W - 360) / Math.max(1, cols - 1));
                const sx = W / 2 + (c - (cols - 1) / 2) * spacing;
                const sy = w.y + r * 100;
                const left = c < cols / 2;
                const x0 = left ? -80 : W + 80;
                const e = makeEnemy(this, w.kind, x0, 480);
                e.mode = 'formation';
                e.ax = sx;
                e.ay = sy;
                e.dur = 2.6;
                e.timer = range(rng, 2, 9);
                e.path = [x0, 480, W / 2, 620, sx + (left ? 300 : -300), sy - 160, sx, sy];
                this.enemies.push(e);
              },
            });
          }
        }
        break;
      }
      case 'heavy': {
        const n = w.kind === 'blimp' || w.kind === 'bomber' ? w.count + Math.floor((this.playerCount - 1) / 2) : this.scaled(w.count);
        for (let i = 0; i < n; i++) {
          this.queue.push({
            at: this.time + i * 1.4,
            spawn: () => {
              const x = ((i + 0.5 + range(rng, -0.2, 0.2)) / n) * (W - 300) + 150;
              const e = makeEnemy(this, w.kind, x, -140);
              if (w.kind === 'heli' || w.kind === 'stealth') {
                e.mode = 'hover';
                e.ax = x;
                e.ay = range(rng, 160, 380);
                e.timer = 3;
              } else {
                e.mode = 'cross';
                e.vy = w.kind === 'bomber' ? 78 : 52;
                e.vx = (x < W / 2 ? 1 : -1) * (w.kind === 'bomber' ? 46 : 24);
              }
              this.enemies.push(e);
            },
          });
        }
        break;
      }
      case 'mines': {
        const n = this.scaled(w.count);
        for (let i = 0; i < n; i++) {
          this.queue.push({
            at: this.time + i * 0.35,
            spawn: () => {
              const e = makeEnemy(this, 'mine', range(rng, 120, W - 120), -50);
              e.mode = 'drift';
              e.vy = range(rng, 95, 140);
              this.enemies.push(e);
            },
          });
        }
        break;
      }
      case 'rush': {
        const n = this.scaled(w.count);
        for (let i = 0; i < n; i++) {
          this.queue.push({
            at: this.time + i * 0.55,
            spawn: () => {
              const target = this.nearestShip(range(rng, 0, W), H);
              const x = clamp((target ? target.x : W / 2) + range(rng, -240, 240), 80, W - 80);
              const e = makeEnemy(this, 'jet', x, -300);
              e.mode = 'leave';
              e.vy = 620 + 30 * this.levelIndex;
              this.enemies.push(e);
              this.events.push({ t: 'jetPass', x, y: 0 });
            },
          });
        }
        break;
      }
      case 'missiles': {
        const n = this.scaled(w.count);
        for (let i = 0; i < n; i++) {
          this.queue.push({ at: this.time + i * 0.6, spawn: () => this.launchMissile(range(rng, 200, W - 200), -40) });
        }
        break;
      }
      case 'supply': {
        const dir = this.supplyCount % 2 === 0 ? 1 : -1;
        this.supplyCount++;
        const e = makeEnemy(this, 'supply', dir > 0 ? -160 : W + 160, 130);
        e.mode = 'cross';
        e.vx = dir * 300;
        e.ax = this.bossSpawned ? Math.ceil(this.playerCount / 2) : this.playerCount; // crates still on board
        // The load is spread evenly across the sky.
        e.timer = (320 + (W - 320) / (e.ax + 1)) / Math.abs(e.vx);
        this.enemies.push(e);
        this.events.push({ t: 'supply', x: e.x, y: e.y });
        break;
      }
    }
  }

  private runSchedule(dt: number): void {
    const waves = this.level.waves;
    const idle = !this.queue.length && !this.enemies.some((e) => e.kind !== 'supply');
    this.clock += idle && this.time > 2 ? dt * 4 : dt;
    while (this.waveIndex < waves.length && waves[this.waveIndex].at <= this.clock) this.startWave(waves[this.waveIndex++]);
    if (this.queue.length) {
      const due = this.queue.filter((q) => q.at <= this.time);
      this.queue = this.queue.filter((q) => q.at > this.time);
      for (const q of due) q.spawn();
    }
    if (this.boss && !this.boss.dying) {
      this.bossSupply -= dt;
      if (this.bossSupply <= 0) {
        this.bossSupply = 26;
        this.startWave({ at: this.time, type: 'supply' });
      }
    }
    if (this.bossSpawned || this.waveIndex < waves.length || this.queue.length) return;
    this.quiet += dt;
    const clear = !this.enemies.some((e) => e.kind !== 'supply');
    if (this.bossWarning === 0 && ((clear && this.quiet > 2) || this.quiet > 20)) {
      this.bossWarning = 3.5;
      this.events.push({ t: 'bossWarning' });
    } else if (this.bossWarning > 0) {
      this.bossWarning -= dt;
      if (this.bossWarning <= 0) {
        this.bossWarning = 0;
        this.bossSpawned = true;
        const power = this.ships.reduce((n, s) => n + upgradeCount(s.loadout), 0) / this.playerCount;
        this.boss = makeBoss(this.level.boss, this.playerCount, this.levelIndex, power);
      }
    }
  }

  /** Skips straight to the boss. Used by tests and the preview tools. */
  skipToBoss(): void {
    this.waveIndex = this.level.waves.length;
    this.queue = [];
    this.enemies = [];
    this.quiet = 30;
  }

  // ---------------------------------------------------------------- step

  step(dt: number, inputs: (PilotInput | undefined)[]): void {
    if (this.status !== 'playing') return;
    this.time += dt;
    this.flash = Math.max(0, this.flash - dt);
    for (const b of this.beams) b.life -= dt;
    this.beams = this.beams.filter((b) => b.life > 0);
    this.runSchedule(dt);
    for (const s of this.ships) this.stepShip(s, inputs[s.slot], dt);
    this.stepBullets(dt);
    for (const e of this.enemies) if (!e.dead) updateEnemy(this, e, dt);
    if (this.boss && !this.boss.dying) updateBoss(this, this.boss, dt);
    this.stepHostiles(dt);
    this.stepLasers(dt);
    this.stepPickups(dt);
    this.collideBodies();
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.stepBossDeath(dt);
    this.checkFailed();
  }

  private stepShip(s: Ship, input: PilotInput | undefined, dt: number): void {
    const present = !!input && input.present;
    let wantBomb = !!input && input.bomb;

    if (present && input) {
      if (s.absent > 0) {
        const near = Math.hypot(input.x - s.liftX, input.y - s.liftY) < 170;
        // Lifting a Piece and setting it straight back is the bomb gesture.
        if (input.piece && s.absent >= 0.12 && s.absent <= 0.55 && near) wantBomb = true;
        if (s.absent >= PARK_AFTER) {
          s.warp = 1;
          s.invuln = Math.max(s.invuln, 2);
        }
      }
      const nx = clamp(input.x, 40, W - 40);
      const ny = clamp(input.y, 60, H - 40);
      // The ship answers its Piece (or stick) with a short, stiff pursuit; Thrusters stiffen it.
      const chase = 1 - Math.exp(-(20 + 3 * s.loadout.thrusters) * dt);
      const px = s.x;
      s.x += (nx - s.x) * chase;
      s.y += (ny - s.y) * chase;
      s.vx += (((s.x - px) / Math.max(dt, 1e-3)) - s.vx) * 0.25;
      s.liftX = nx;
      s.liftY = ny;
      s.aim = clamp(input.aim, -MAX_AIM, MAX_AIM);
      s.absent = 0;
    } else {
      s.absent += dt;
      s.vx *= 0.9;
    }
    s.present = present;
    s.invuln = Math.max(0, s.invuln - dt);
    s.warp = Math.max(0, s.warp - dt);

    if (!s.alive) {
      if (s.respawn > 0) {
        s.respawn -= dt;
        if (s.respawn <= 0) {
          s.alive = true;
          s.hull = maxHull(s.loadout);
          s.shield = s.loadout.shield;
          s.invuln = 3 + 0.35 * s.loadout.veteran;
          this.events.push({ t: 'respawn', x: s.x, y: s.y, slot: s.slot });
        }
      } else if (this.reserves > 0) {
        this.reserves--;
        s.respawn = 3;
      }
      return;
    }

    if (s.absent >= PARK_AFTER || s.warp > 0) return;

    if (s.shield < s.loadout.shield) {
      s.shieldTimer += dt;
      if (s.shieldTimer > 11) {
        s.shield++;
        s.shieldTimer = 0;
      }
    }

    if (wantBomb && s.loadout.bombs > 0) this.smartBomb(s);
    this.fireGuns(s, dt);
    this.stepSpecials(s, dt);
  }

  /** Nova pulses, the beam lance, flares and the repair rig tick on their own clocks. */
  private stepSpecials(s: Ship, dt: number): void {
    const l = s.loadout;
    if (l.regen > 0 && s.hull < maxHull(l)) {
      s.regenTimer += dt;
      if (s.regenTimer >= Math.max(5, 24 - 1.8 * l.regen)) {
        s.regenTimer = 0;
        s.hull++;
        this.events.push({ t: 'pickup', x: s.x, y: s.y, slot: s.slot, kind: 'repair' });
      }
    }
    if (l.nova > 0) {
      s.novaCd -= dt;
      if (s.novaCd <= 0) {
        s.novaCd = Math.max(2.2, 7 - 0.45 * l.nova);
        const r = 170 + 26 * l.nova;
        const dmg = 5 + 2 * l.nova;
        for (const e of this.enemies) {
          if (!e.dead && e.kind !== 'supply' && (e.x - s.x) ** 2 + (e.y - s.y) ** 2 < r * r) this.damageEnemy(e, dmg, s.slot);
        }
        if (this.boss && !this.boss.entering && !this.boss.dying) {
          for (const p of this.boss.parts) {
            if (p.alive && (p.x - s.x) ** 2 + (p.y - s.y) ** 2 < r * r) this.damagePart(p, dmg * 0.5, s.slot);
          }
        }
        this.events.push({ t: 'explosion', x: s.x, y: s.y, size: 2 });
      }
    }
    if (l.beam > 0) {
      s.beamCd -= dt;
      if (s.beamCd <= 0) {
        s.beamCd = 0.85;
        this.fireBeam(s);
      }
    }
    if (l.flare > 0) {
      s.flareCd -= dt;
      if (s.flareCd <= 0) {
        s.flareCd = 1.1;
        const r = 130 + 16 * l.flare;
        let best: Hostile | null = null;
        let bd = r * r;
        for (const h of this.hostiles) {
          const d = (h.x - s.x) ** 2 + (h.y - s.y) ** 2;
          if (d < bd) {
            bd = d;
            best = h;
          }
        }
        if (best) {
          best.life = 0;
          this.events.push({ t: 'explosion', x: best.x, y: best.y, size: 1 });
        }
      }
    }
  }

  private fireBeam(s: Ship): void {
    const l = s.loadout;
    const range = 540 + 22 * l.beam;
    const cone = 0.16 + 0.008 * l.beam;
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
    type T = { x: number; y: number; d: number; part: BossPart | null; enemy: Enemy | null };
    const cands: T[] = [];
    const consider = (x: number, y: number, part: BossPart | null, enemy: Enemy | null) => {
      const dx = x - s.x;
      const dy = y - s.y;
      const d = Math.hypot(dx, dy);
      if (d > range || d < 1) return;
      if (Math.abs(wrap(Math.atan2(dx, -dy) - s.aim)) > cone) return;
      cands.push({ x, y, d, part, enemy });
    };
    for (const e of this.enemies) if (!e.dead && e.kind !== 'supply') consider(e.x, e.y, null, e);
    if (this.boss && !this.boss.entering && !this.boss.dying) {
      for (const p of this.boss.parts) if (p.alive) consider(p.x, p.y, p, null);
    }
    cands.sort((a, b) => a.d - b.d);
    const hits = cands.slice(0, 1 + Math.floor(l.beam / 4));
    if (!hits.length) return;
    const dmg = 4 + 1.5 * l.beam;
    for (const h of hits) {
      if (h.enemy) this.damageEnemy(h.enemy, dmg, s.slot);
      if (h.part) this.damagePart(h.part, dmg, s.slot);
      this.beams.push({ x1: s.x, y1: s.y - 40, x2: h.x, y2: h.y, life: 0.12, slot: s.slot });
    }
    this.events.push({ t: 'laser', x: s.x, y: s.y - 60 });
  }

  private hasTargets(): boolean {
    if (this.boss && !this.boss.entering && !this.boss.dying) return true;
    return this.enemies.some((e) => e.kind !== 'supply' && e.y > -30 && e.x > -30 && e.x < W + 30);
  }

  private fireGuns(s: Ship, dt: number): void {
    s.fireCd -= dt;
    s.missileCd -= dt;
    s.droneCd -= dt;
    // Guns hold fire on an empty sky.
    if (!this.hasTargets()) return;
    const l = s.loadout;

    const shoot = (dx: number, angle: number, damage: number, kind: Bullet['kind']) => {
      let a = s.aim + angle;
      // The Scope bends each round a little way toward the nearest target in front.
      if (l.scope > 0 && (kind === 'shot' || kind === 'heavy')) {
        let bd = 700 * 700;
        let want = 0;
        for (const e of this.enemies) {
          if (e.dead || e.kind === 'supply') continue;
          const dx2 = e.x - s.x;
          const dy2 = e.y - s.y;
          const d2 = dx2 * dx2 + dy2 * dy2;
          if (d2 >= bd || dy2 > -40) continue;
          bd = d2;
          want = Math.atan2(dx2, -dy2);
        }
        const diff = Math.atan2(Math.sin(want - a), Math.cos(want - a));
        a += Math.max(-0.05 * l.scope, Math.min(0.05 * l.scope, diff));
      }
      const speed = kind === 'heavy' ? 1350 : 1550;
      const hit = damage * (1 + 0.2 * l.power);
      this.bullets.push({
        x: s.x + dx, y: s.y - 46, vx: Math.sin(a) * speed, vy: -Math.cos(a) * speed, damage: hit, owner: s.slot, kind, life: 1.2,
        pierce: kind === 'shot' || kind === 'heavy' ? l.pierce : 0,
        splash: l.splash,
        struck: [],
      });
    };

    if (s.fireCd <= 0) {
      s.fireCd = 0.135 / (1 + 0.13 * l.rate);
      const pattern = CANNON_PATTERNS[l.cannon] ?? [0];
      const dmg = CANNON_DAMAGE[l.cannon] ?? 2;
      for (const off of pattern) {
        if (off === 0) {
          shoot(0, 0, dmg, 'shot');
        } else {
          const ang = Math.min(0.16, off * 0.0035);
          shoot(-off, -ang, dmg, 'shot');
          shoot(off, ang, dmg, 'shot');
        }
      }
      if (l.sidepods > 0) {
        const pd = 0.8 + 0.16 * l.sidepods;
        shoot(-52, 0, pd, 'shot');
        shoot(52, 0, pd, 'shot');
      }
      this.events.push({ t: 'shot', x: s.x, y: s.y, slot: s.slot });
    }

    s.tailCd -= dt;
    if (l.tailgun > 0 && s.tailCd <= 0) {
      s.tailCd = 0.3;
      const n = Math.ceil(l.tailgun / 2);
      for (let i = 0; i < n; i++) {
        const spread = (i - (n - 1) / 2) * 0.18;
        const a = s.aim + Math.PI + spread;
        this.bullets.push({
          x: s.x, y: s.y + 46, vx: Math.sin(a) * 900, vy: -Math.cos(a) * 900,
          damage: 1.5 * (1 + 0.2 * l.power), owner: s.slot, kind: 'shot', life: 0.9, splash: l.splash, struck: [],
        });
      }
    }

    if (l.missiles > 0 && s.missileCd <= 0) {
      s.missileCd = 1.5;
      for (let i = 0; i < l.missiles; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        this.bullets.push({
          x: s.x + side * (30 + Math.floor(i / 2) * 14), y: s.y, vx: side * 260, vy: -260,
          damage: 5 + 0.4 * l.missiles, owner: s.slot, kind: 'missile', life: 2.6, splash: l.splash, struck: [],
        });
      }
      this.events.push({ t: 'missile', x: s.x, y: s.y, slot: s.slot });
    }

    if (l.drones > 0 && s.droneCd <= 0) {
      s.droneCd = 0.28;
      for (const [dx, dy] of droneOffsets(l.drones)) {
        this.bullets.push({ x: s.x + dx, y: s.y + dy, vx: 0, vy: -1300, damage: 1.1, owner: s.slot, kind: 'drone', life: 1.2, splash: l.splash, struck: [] });
      }
    }
  }

  private smartBomb(s: Ship): void {
    s.loadout.bombs--;
    s.invuln = Math.max(s.invuln, 1.8);
    this.flash = 0.45;
    this.events.push({ t: 'bomb', x: s.x, y: s.y, slot: s.slot });
    this.hostiles = [];
    this.lasers = [];
    for (const e of this.enemies) {
      if (e.kind !== 'supply' && e.y > -60) this.damageEnemy(e, BOMB_DAMAGE, s.slot);
    }
    if (this.boss && !this.boss.entering && !this.boss.dying) {
      const alive = this.boss.parts.filter((p) => p.alive);
      for (const p of alive) this.damagePart(p, (BOMB_DAMAGE * 2) / alive.length, s.slot);
    }
  }

  private stepBullets(dt: number): void {
    for (const b of this.bullets) {
      b.life -= dt;
      if (b.kind === 'missile') {
        const t = this.missileTarget(b.x, b.y);
        if (t) {
          const d = Math.hypot(t.x - b.x, t.y - b.y) || 1;
          b.vx += (((t.x - b.x) / d) * 900 - b.vx) * Math.min(1, dt * 5);
          b.vy += (((t.y - b.y) / d) * 900 - b.vy) * Math.min(1, dt * 5);
        } else {
          b.vy -= 900 * dt;
          b.vx *= 0.96;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life > 0) this.hitTargets(b);
    }
    this.bullets = this.bullets.filter((b) => b.life > 0 && b.y > -40 && b.x > -40 && b.x < W + 40 && b.y < H + 40);
  }

  private missileTarget(x: number, y: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bd = 900 ** 2;
    const consider = (t: { x: number; y: number }) => {
      const d = (t.x - x) ** 2 + (t.y - y) ** 2;
      if (d < bd && t.y > 0) {
        bd = d;
        best = t;
      }
    };
    for (const e of this.enemies) if (!e.dead && e.kind !== 'supply') consider(e);
    if (this.boss && !this.boss.entering && !this.boss.dying) for (const p of this.boss.parts) if (p.alive) consider(p);
    return best;
  }

  private splashBurst(x: number, y: number, rank: number, damage: number, owner: number, except: Enemy | BossPart | null): void {
    if (rank <= 0) return;
    const r = 42 + 9 * rank;
    for (const e of this.enemies) {
      if (e.dead || e.kind === 'supply' || e === except) continue;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 < r * r) this.damageEnemy(e, damage * 0.35, owner);
    }
    if (this.boss && !this.boss.entering && !this.boss.dying) {
      for (const p of this.boss.parts) {
        if (p.alive && p !== except && (p.x - x) ** 2 + (p.y - y) ** 2 < r * r) this.damagePart(p, damage * 0.35, owner);
      }
    }
    this.events.push({ t: 'explosion', x, y, size: 1 });
  }

  private hitTargets(b: Bullet): void {
    for (const e of this.enemies) {
      if (e.dead || e.kind === 'supply') continue;
      if (b.struck?.includes(e.id)) continue;
      const reach = e.r + 8;
      if (Math.abs(e.x - b.x) > reach || Math.abs(e.y - b.y) > reach) continue;
      if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 > reach * reach || e.y < -20) continue;
      this.events.push({ t: 'hit', x: b.x, y: b.y, armored: SPECS[e.kind].size === 3 });
      this.damageEnemy(e, b.damage, b.owner);
      this.splashBurst(b.x, b.y, b.splash ?? 0, b.damage, b.owner, e);
      if ((b.pierce ?? 0) > 0) {
        b.pierce = (b.pierce ?? 0) - 1;
        (b.struck ??= []).push(e.id);
        return;
      }
      b.life = 0;
      return;
    }
    const boss = this.boss;
    if (!boss || boss.entering || boss.dying) return;
    for (const p of boss.parts) {
      if (!p.alive || (p.x - b.x) ** 2 + (p.y - b.y) ** 2 > (p.r + 8) ** 2) continue;
      b.life = 0;
      const armored = p.kind === 'core' && coreArmored(boss);
      this.events.push({ t: 'hit', x: b.x, y: b.y, armored: true });
      this.damagePart(p, b.damage * (armored ? 0.35 : 1), b.owner);
      this.splashBurst(b.x, b.y, b.splash ?? 0, b.damage, b.owner, p);
      return;
    }
  }

  private damageEnemy(e: Enemy, damage: number, owner: number): void {
    if (e.dead) return;
    e.hp -= damage;
    e.flash = 0.07;
    if (e.hp > 0) return;
    e.dead = true;
    const spec = SPECS[e.kind];
    const ship = this.ship(owner);
    if (ship) {
      ship.score += Math.round(spec.score * (1 + 0.15 * ship.loadout.greed));
      ship.kills++;
      if (ship.loadout.lucky > 0 && this.rng() < 0.025 * ship.loadout.lucky) this.spawnPickup('repair', e.x, e.y);
    }
    this.events.push({ t: 'explosion', x: e.x, y: e.y, size: spec.size });
    if (e.kind === 'mine') for (let i = 0; i < 8; i++) this.fire(e.x, e.y, (i / 8) * Math.PI * 2 + e.seed, 250, 'tracer');
    if (this.rng() < spec.dropChance) this.spawnPickup(this.randomUpgradeKind(), e.x, e.y);
  }

  private damagePart(p: BossPart, damage: number, owner: number): void {
    if (!p.alive || !this.boss) return;
    p.hp -= damage;
    p.flash = 0.06;
    const ship = this.ship(owner);
    if (ship) ship.score += Math.round(damage);
    if (p.hp > 0) return;
    p.hp = 0;
    p.alive = false;
    this.events.push({ t: 'explosion', x: p.x, y: p.y, size: 3 });
    if (ship) {
      ship.score += 1500;
      ship.kills++;
    }
    const finished = this.boss.parts.every((q) => !q.alive) || p.kind === 'core';
    if (finished) {
      this.boss.dying = 0.001;
      this.hostiles = [];
      this.lasers = [];
      for (const e of this.enemies) if (e.kind !== 'supply') this.damageEnemy(e, 1e6, owner);
      this.events.push({ t: 'bossDown' });
    } else {
      if (this.rng() < 0.2) this.spawnPickup(this.randomUpgradeKind(), p.x, p.y);
    }
  }

  private stepBossDeath(dt: number): void {
    const b = this.boss;
    if (!b || !b.dying) return;
    const before = b.dying;
    b.dying += dt;
    b.y += 40 * dt;
    if (Math.floor(before * 9) !== Math.floor(b.dying * 9) && b.dying < 3) {
      const p = b.parts[Math.floor(this.rng() * b.parts.length)];
      this.events.push({ t: 'explosion', x: p.x + range(this.rng, -90, 90), y: p.y + range(this.rng, -70, 70), size: this.rng() < 0.2 ? 3 : 2 });
    }
    if (before < 3 && b.dying >= 3) {
      this.flash = 0.6;
      this.events.push({ t: 'explosion', x: b.x, y: b.y, size: 4 });
      for (const p of b.parts) this.events.push({ t: 'explosion', x: p.x, y: p.y, size: 3 });
      this.outro = 3.5;
    }
    if (b.dying >= 3) {
      this.outro -= dt;
      if (this.outro <= 0) {
        this.status = 'cleared';
        this.events.push({ t: 'cleared' });
      }
    }
  }

  private hurt(s: Ship): void {
    if (!this.inPlay(s) || s.invuln > 0) return;
    if (s.shield > 0) {
      s.shield--;
      s.shieldTimer = 0;
      s.invuln = 1;
      this.events.push({ t: 'shieldHit', x: s.x, y: s.y, slot: s.slot });
      return;
    }
    s.hull--;
    s.invuln = 1.7;
    if (s.hull > 0) {
      this.events.push({ t: 'playerHit', x: s.x, y: s.y, slot: s.slot });
      return;
    }
    s.alive = false;
    s.respawn = 0;
    this.events.push({ t: 'playerDown', x: s.x, y: s.y, slot: s.slot });
    this.events.push({ t: 'explosion', x: s.x, y: s.y, size: 3 });
  }

  private stepHostiles(dt: number): void {
    const keep: Hostile[] = [];
    for (const h of this.hostiles) {
      h.life -= dt;
      if (h.kind === 'bomb') h.vy += 160 * dt;
      if (h.kind === 'rocket') h.vy += 560 * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;

      let gone = false;
      for (const s of this.ships) {
        if (!this.inPlay(s)) continue;
        if ((s.x - h.x) ** 2 + (s.y - h.y) ** 2 < (h.r + SHIP_HIT_R) ** 2) {
          if (h.kind === 'bomb') h.life = 0;
          else {
            this.hurt(s);
            gone = true;
          }
          break;
        }
      }
      if (gone) continue;
      if (h.life <= 0) {
        if (h.kind === 'bomb') {
          this.events.push({ t: 'explosion', x: h.x, y: h.y, size: 2 });
          for (const s of this.ships) if ((s.x - h.x) ** 2 + (s.y - h.y) ** 2 < 105 ** 2) this.hurt(s);
        }
        continue;
      }
      if (h.x > -60 && h.x < W + 60 && h.y > -80 && h.y < H + 60) keep.push(h);
    }
    this.hostiles = keep;
  }

  private stepLasers(dt: number): void {
    for (const l of this.lasers) {
      if (this.boss && this.boss.dying) {
        l.active = 0;
        l.warn = 0;
        continue;
      }
      if (l.warn > 0) {
        l.warn -= dt;
        if (l.warn <= 0) this.events.push({ t: 'laser', x: l.x, y: l.y });
        continue;
      }
      l.active -= dt;
      l.angle += l.sweep * dt;
      const ux = Math.cos(l.angle);
      const uy = Math.sin(l.angle);
      for (const s of this.ships) {
        const dx = s.x - l.x;
        const dy = s.y - l.y;
        if (dx * ux + dy * uy < 0) continue;
        if (Math.abs(dx * uy - dy * ux) < l.width / 2 + SHIP_HIT_R * 0.6) this.hurt(s);
      }
    }
    this.lasers = this.lasers.filter((l) => l.warn > 0 || l.active > 0);
  }

  private stepPickups(dt: number): void {
    const keep: Pickup[] = [];
    for (const p of this.pickups) {
      p.t += dt;
      p.vy += (100 - p.vy) * Math.min(1, dt * 2);
      p.vx *= 1 - Math.min(1, dt * 0.8);

      // Crates lean toward the nearest ship, gently: you still have to fly over and get them.
      const s = this.collectorNear(p);
      let pullX = 0;
      let pullY = 0;
      if (s) {
        const radius = 260 + 38 * s.loadout.magnet;
        const d = Math.hypot(s.x - p.x, s.y - p.y) || 1;
        if (d < radius) {
          const strength = (38 + 22 * s.loadout.magnet) * (0.35 + 0.65 * (1 - d / radius));
          pullX = ((s.x - p.x) / d) * strength;
          pullY = ((s.y - p.y) / d) * strength;
        }
      }
      p.x = clamp(p.x + (p.vx + pullX) * dt, 30, W - 30);
      p.y += (p.vy + pullY) * dt;

      if (p.t > 0.25 && this.tryCollect(p)) continue;
      if (p.y < H + 50) keep.push(p);
    }
    this.pickups = keep;
  }

  private collectorNear(p: Pickup): Ship | null {
    let best: Ship | null = null;
    let bd = Infinity;
    for (const s of this.ships) {
      if (!s.alive || !s.present || s.warp > 0) continue;
      const d = (s.x - p.x) ** 2 + (s.y - p.y) ** 2;
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  }

  private tryCollect(p: Pickup): boolean {
    const s = this.collectorNear(p);
    const grab = GRAB_R + 9 * (s?.loadout.reach ?? 0);
    if (!s || (s.x - p.x) ** 2 + (s.y - p.y) ** 2 > grab * grab) return false;
    let kind = p.kind;
    if (kind === 'repair') {
      s.hull = Math.min(maxHull(s.loadout), s.hull + 1);
    } else {
      // A crate is never wasted: a maxed upgrade turns into one this ship can still use.
      if (!canUpgrade(s.loadout, kind)) kind = this.randomUpgrade([s]) ?? kind;
      if (!applyUpgrade(s.loadout, kind)) s.score += 500;
      else if (kind === 'shield') s.shield = s.loadout.shield;
      else if (kind === 'armor') s.hull++;
    }
    s.score += 10;
    this.events.push({ t: 'pickup', x: s.x, y: s.y, slot: s.slot, kind });
    return true;
  }

  private collideBodies(): void {
    for (const s of this.ships) {
      if (!this.inPlay(s) || s.invuln > 0) continue;
      for (const e of this.enemies) {
        if (e.dead || e.kind === 'supply') continue;
        if ((s.x - e.x) ** 2 + (s.y - e.y) ** 2 < (e.r * 0.72 + SHIP_HIT_R) ** 2) {
          this.hurt(s);
          this.damageEnemy(e, SPECS[e.kind].size === 1 ? 1e6 : 20, s.slot);
          break;
        }
      }
      const b = this.boss;
      if (b && !b.dying) {
        for (const p of b.parts) {
          if (p.alive && (s.x - p.x) ** 2 + (s.y - p.y) ** 2 < (p.r * 0.8 + SHIP_HIT_R) ** 2) this.hurt(s);
        }
      }
    }
  }

  private checkFailed(): void {
    if (!this.ships.length || (this.boss && this.boss.dying)) return;
    if (this.reserves <= 0 && this.ships.every((s) => !s.alive && s.respawn <= 0)) {
      this.status = 'failed';
      this.events.push({ t: 'failed' });
    }
  }

  get bossFraction(): number {
    return this.boss ? bossHealth(this.boss) : 0;
  }
}
