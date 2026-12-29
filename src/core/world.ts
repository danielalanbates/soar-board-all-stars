// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import { GRAB_R, H, MAX_AIM, PARK_AFTER, PLAYER_NAMES, SHIP_HIT_R, W, wrapAngle } from './const.ts';
import { bossHealth, coreArmored, makeBoss, updateBoss } from './bosses.ts';
import { makeEnemy, SPECS, updateEnemy } from './enemies.ts';
import { LEVELS } from './levels.ts';
import { DIFFICULTIES } from './difficulty.ts';
import type { Difficulty, DifficultySpec } from './difficulty.ts';
import { clamp, makeRng, range } from './rng.ts';
import type { Rng } from './rng.ts';
import type {
  Beam, Boss, BossPart, Bullet, Enemy, Hostile, Laser, LevelDef, Participant, Pickup, PickupKind, PilotInput, Ship, SimEvent, UpgradeKey, Wave,
} from './types.ts';
import { applyUpgrade, canUpgrade, CANNON_DAMAGE, CANNON_PATTERNS, droneOffsets, maxHull, newLoadout, UPGRADES, UPGRADE_KEYS, upgradeCount } from './upgrades.ts';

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
  readonly difficulty: Difficulty;
  readonly diffSpec: DifficultySpec;
  /** Revives performed by allies this mission; the channel may be used twice. */
  revivesUsed = 0;
  private bossHurt = false;
  private bossPhase = 0;
  /** Squad-wide transient effects and bookkeeping. */
  brakeT = 0;
  killFeed: { text: string; until: number } | null = null;
  banner: { text: string; until: number } | null = null;
  objective: { kind: 'bomber' | 'rush' | 'formation' | 'escort'; left: number; done: boolean } | null = null;
  readonly seed: number;
  readonly modifier: string;
  bombsUsed = 0;
  goldenKilled = false;
  /** Seconds the squad has held formation flight (<170px apart), and whether it counts. */
  formT = 0;
  formationOn = false;
  private deathsTotal = 0;
  cratesSpawned = 0;
  seenKinds = new Set<string>();
  perfects = 0;
  bombKillsMax = 0;
  private blastT = 0;
  private blastKills = 0;
  /** NG+ loop count, set by the app at launch; deepens boss hull encounters. */
  ngPlus = 0;

  noteKind(kind: string): void {
    this.seenKinds.add(kind);
  }
  private miniSpawned = false;
  private waveTypesSeen = new Set<string>();
  private tipsSeen = new Set<string>();
  taggedPart: BossPart | null = null;
  private tagUntil = 0;
  private partStreak = 0;
  private lastPartAt = -99;
  private hitsTaken = 0;
  private groupSeq = 0;
  private groupHitBase = new Map<number, number>();
  private meteorT = 6;

  constructor(
    levelIndex: number,
    participants: Participant[],
    seed = 1,
    difficulty: Difficulty = 'pilot',
    modifier = '',
    levelOverride?: LevelDef,
  ) {
    this.levelIndex = levelIndex;
    this.level = levelOverride ?? LEVELS[levelIndex];
    this.rng = makeRng(seed + levelIndex * 7919);
    this.seed = seed;
    this.modifier = modifier;
    this.difficulty = difficulty;
    this.diffSpec = DIFFICULTIES[difficulty];
    for (const p of participants) this.addShip(p);
    this.reserves = modifier === 'onehull' ? 1 : 3 + 3 * participants.length + this.diffSpec.reservesBonus;
    if (this.level.objective) {
      this.objective = { kind: this.level.objective.kind, left: this.level.objective.count, done: false };
    }
  }

  /** Seconds until the next wave starts (0 while the boss is inbound). */
  nextWaveIn(): number {
    const w = this.level.waves[this.waveIndex];
    if (w) return Math.max(0, w.at - this.clock);
    const last = this.level.waves[this.level.waves.length - 1];
    return this.bossSpawned ? 0 : Math.max(0, (last ? last.at + 6 : 0) - this.clock);
  }

  /** 1-based number of the wave now in flight (for debriefs). */
  waveNumber(): number {
    return Math.min(this.level.waves.length, this.waveIndex + 1);
  }

  /** Fraction of the mission's waves already launched. */
  waveProgress(): number {
    return Math.min(1, this.waveIndex / Math.max(1, this.level.waves.length));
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
      shotsFired: 0,
      hitsLanded: 0,
      grazes: 0,
      deaths: 0,
      bossDmg: 0,
      bombCd: 0,
      pendingBomb: 0,
      revive: 0,
      reserveSpent: false,
      combo: 0,
      comboT: 0,
      lastKillAt: -99,
      popT: 0,
      hitT: 0,
      kick: 0,
      muzzleT: 0,
      bombCharge: 0,
      heatT: 0,
      overheatT: 0,
      recallCd: 1,
      ghostT: 0,
      lanceT: 0,
      scoreMultT: 0,
      ablative: p.loadout.armor >= 5,
      crateStreak: 0,
      crateTimer: 0,
      kindKills: {},
      bossDamage: 0,
      cratesTaken: 0,
      revivesGiven: 0,
      causes: [],
      hitDir: 0,
      hitDirT: 0,
      breakdown: { kills: 0, boss: 0, bonus: 0 },
      dmgDealt: 0,
      dmgTaken: 0,
      maxCombo: 0,
      flakCd: 0.5,
      teslaCd: 0.8,
      callsign: p.callsign,
      milestones: new Set<string>(),
    };
    if (this.modifier === 'glass' || this.modifier === 'onehull') ship.hull = 1;
    this.ships.push(ship);
    this.ships.sort((a, b) => a.slot - b.slot);
    return ship;
  }

  ship(slot: number): Ship | undefined {
    return this.ships.find((s) => s.slot === slot);
  }

  /** Pilot's chosen callsign, falling back to the slot colour name. */
  private callsign(slot: number): string {
    return this.ship(slot)?.callsign || PLAYER_NAMES[slot] || 'Pilot';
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
    // Half of warhead missiles are armoured and need focused fire.
    if (this.rng() < 0.5) {
      e.hp *= 3;
      e.maxHp *= 3;
    }
    e.mode = 'home';
    e.vx = 0;
    e.vy = 260;
    this.enemies.push(e);
    this.events.push({ t: 'rocket', x, y });
  }

  dropCrate(x: number, y: number): void {
    const hurt = this.ships.some((s) => s.alive && s.hull < maxHull(s.loadout));
    const shieldDown = this.ships.some((s) => s.alive && s.loadout.shield > 0 && s.shield < s.loadout.shield);
    // A Bounty pilot fattens the drop: extra crates ride along with the usual one.
    const extras = this.ships.reduce((n, s) => n + Math.floor(s.loadout.bounty / 5), 0);
    for (let i = 0; i <= extras; i++) {
      let kind: PickupKind;
      // A lone pilot on one hull is never left waiting for a repair crate.
      if (i === 0 && this.playerCount === 1 && this.ships.some((s) => s.alive && s.hull === 1)) kind = 'repair';
      else if (hurt && this.rng() < 0.2) kind = 'repair';
      else if (shieldDown && this.rng() < 0.3) kind = 'shield';
      else if (this.rng() < 0.1) kind = 'bombs';
      else kind = this.randomUpgradeKind();
      this.spawnPickup(kind, x + (i === 0 ? 0 : i % 2 ? 46 : -46), y);
    }
    this.events.push({ t: 'crateDrop', x, y });
  }

  spawnPickup(kind: PickupKind, x: number, y: number, epic = false): void {
    this.cratesSpawned++;
    this.pickups.push({ kind, x, y, vx: range(this.rng, -30, 30), vy: -60, t: 0, epic });
  }

  private randomUpgrade(ships: Ship[]): UpgradeKey | null {
    const open = UPGRADE_KEYS.filter((k) => ships.some((s) => canUpgrade(s.loadout, k)));
    // Weapon systems a pilot has never owned come first, so every player is
    // guaranteed to meet missiles, then the laser, early on a run instead of
    // hoping a uniform draw over every rack finds them.
    for (const key of ['missiles', 'beam'] as UpgradeKey[]) {
      const pending = this.pickups.some((p) => p.kind === key);
      if (open.includes(key) && !pending && ships.every((s) => s.loadout[key] === 0)) return key;
    }
    // Until every pilot carries seekers, missile racks keep turning up often.
    if (open.includes('missiles') && ships.some((s) => s.loadout.missiles === 0) && this.rng() < 0.5) return 'missiles';
    // Cannons matter most, so they turn up more often.
    if (open.includes('cannon') && this.rng() < 0.25) return 'cannon';
    return open.length ? open[Math.floor(this.rng() * open.length)] : null;
  }

  private randomUpgradeKind(): PickupKind {
    return this.randomUpgrade(this.ships) ?? 'repair';
  }

  // ---------------------------------------------------------------- waves

  private scaled(count: number): number {
    let f = 1 + 0.22 * (this.playerCount - 1);
    if (this.modifier === 'dense') f *= 1.3;
    if (this.deathsTotal >= 2) f *= 0.85;
    return Math.max(1, Math.round(count * f));
  }

  private raiseBanner(text: string): void {
    this.banner = { text, until: this.time + 3.5 };
  }

  private startWave(w: Wave): void {
    if (this.levelIndex === 0 && w.type === 'stream' && !this.tipsSeen.has('guns')) {
      this.tipsSeen.add('guns');
      this.raiseBanner('Guns fire on their own — fly and aim');
    }
    const BANNERS: Partial<Record<Wave['type'], string>> = {
      formation: 'Fighter screen',
      heavy: 'Heavyweights',
      rush: 'Rush incoming',
      missiles: 'Seeker swarm',
      helix: 'Helix stream',
      crossfire: 'Crossfire',
      convoy: 'Convoy',
      ambush: 'Ambush — watch for stealth',
      gauntlet: 'Mine gauntlet',
    };
    const bannerText = BANNERS[w.type];
    if (bannerText && !this.waveTypesSeen.has(w.type)) {
      this.waveTypesSeen.add(w.type);
      this.raiseBanner(bannerText);
    }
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
        const gid = ++this.groupSeq;
        this.groupHitBase.set(gid, this.hitsTaken);
        const ringShape = w.rows >= 3 && cols >= 3 && rng() < 0.5;
        const arrowShape = !ringShape && rng() < 0.5;
        for (let r = 0; r < w.rows; r++) {
          for (let c = 0; c < cols; c++) {
            const i = r * cols + c;
            this.queue.push({
              at: this.time + i * 0.09,
              spawn: () => {
                const spacing = Math.min(170, (W - 360) / Math.max(1, cols - 1));
                let sx = W / 2 + (c - (cols - 1) / 2) * spacing;
                let sy = w.y + r * 100;
                if (ringShape) {
                  const ang = (i / Math.max(1, w.rows * cols)) * Math.PI * 2;
                  sx = W / 2 + Math.cos(ang) * 230;
                  sy = 250 + Math.sin(ang) * 130;
                } else if (arrowShape) {
                  sx = W / 2 + (c - (cols - 1) / 2) * spacing * (1 - r * 0.09);
                }
                const left = c < cols / 2;
                const x0 = left ? -80 : W + 80;
                const e = makeEnemy(this, w.kind, x0, 480);
                e.mode = 'formation';
                e.ax = sx;
                e.ay = sy;
                e.dur = 2.6;
                e.timer = range(rng, 2, 9);
                e.path = [x0, 480, W / 2, 620, sx + (left ? 300 : -300), sy - 160, sx, sy];
                e.group = gid;
                if (i === 0) e.leader = true;
                if (w.kind === 'fighter') {
                  if (rng() < 0.3) e.shield = 8;
                  if (rng() < 0.25) e.split = true;
                }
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
              if (rng() < 0.2) {
                e.elite = true;
                e.hp *= 1.6;
                e.maxHp *= 1.6;
              }
              if (w.kind === 'heli' && rng() < 0.3) e.jam = true;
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
              // In the stratosphere half the rush climbs up from below instead.
              if (this.levelIndex === 4 && i % 2 === 1) {
                const bx = clamp(W / 2 + range(rng, -520, 520), 80, W - 80);
                const climber = makeEnemy(this, 'jet', bx, H + 90);
                climber.mode = 'leave';
                climber.vy = -(620 + 30 * this.levelIndex);
                this.enemies.push(climber);
                this.events.push({ t: 'jetPass', x: bx, y: H });
                return;
              }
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
        if (this.levelIndex >= 2) {
          // Later supply runs come with a fighter escort riding alongside.
          for (const back of [260, 440]) {
            const escort = makeEnemy(this, 'fighter', e.x - dir * back, 130 + (back === 260 ? -26 : 30));
            escort.mode = 'cross';
            escort.vx = dir * 300;
            this.enemies.push(escort);
          }
        }
        break;
      }
      case 'helix': {
        for (let i = 0; i < this.scaled(w.count); i++) {
          this.queue.push({
            at: this.time + i * 0.22,
            spawn: () => {
              const e = makeEnemy(this, w.kind, range(rng, 300, W - 300), -80);
              e.mode = 'sine';
              e.ax = e.x;
              e.vy = 170;
              e.seed = i * 0.9;
              this.enemies.push(e);
            },
          });
        }
        break;
      }
      case 'crossfire': {
        for (let i = 0; i < this.scaled(w.count); i++) {
          this.queue.push({
            at: this.time + i * 0.3,
            spawn: () => {
              const dir = i % 2 === 0 ? 1 : -1;
              const e = makeEnemy(this, 'jet', dir > 0 ? -120 : W + 120, range(rng, 140, 420));
              e.mode = 'cross';
              e.vx = dir * (520 + 30 * this.levelIndex);
              e.vy = range(rng, -40, 90);
              this.enemies.push(e);
            },
          });
        }
        break;
      }
      case 'column': {
        const lane = range(rng, 260, W - 260);
        for (let i = 0; i < this.scaled(w.count); i++) {
          this.queue.push({
            at: this.time + i * 0.28,
            spawn: () => {
              const e = makeEnemy(this, w.kind, lane + range(rng, -26, 26), -80);
              e.mode = 'leave';
              e.vy = 260 + 12 * this.levelIndex;
              this.enemies.push(e);
            },
          });
        }
        break;
      }
      case 'convoy': {
        const dir = rng() < 0.5 ? 1 : -1;
        const baseY = range(rng, 200, 320);
        for (let i = 0; i < this.scaled(w.count); i++) {
          this.queue.push({
            at: this.time + i * 1.1,
            spawn: () => {
              const b = makeEnemy(this, 'bomber', dir > 0 ? -160 : W + 160, baseY);
              b.mode = 'cross';
              b.vx = dir * 150;
              b.vy = 30;
              this.enemies.push(b);
              const escort = makeEnemy(this, 'fighter', b.x - dir * 170, baseY - 70);
              escort.mode = 'cross';
              escort.vx = dir * 210;
              escort.vy = 24;
              this.enemies.push(escort);
            },
          });
        }
        break;
      }
      case 'ambush': {
        for (let i = 0; i < this.scaled(w.count); i++) {
          this.queue.push({
            at: this.time + i * 0.5,
            spawn: () => {
              const e = makeEnemy(this, 'stealth', range(rng, 300, W - 300), 170 + (i % 2) * 90);
              e.mode = 'hover';
              e.vy = 0;
              this.enemies.push(e);
            },
          });
        }
        this.events.push({ t: 'jetPass', x: W / 2, y: 200 });
        break;
      }
      case 'gauntlet': {
        const gapX = range(rng, 500, W - 500);
        for (let i = 0; i < this.scaled(w.count); i++) {
          this.queue.push({
            at: this.time + i * 0.16,
            spawn: () => {
              const side = i % 2 === 0 ? -1 : 1;
              const off = 240 + Math.floor(i / 2) * 150;
              const m = makeEnemy(this, 'mine', clamp(gapX + side * off, 60, W - 60), -60 - Math.floor(i / 2) * 130);
              m.mode = 'drift';
              m.ax = m.x;
              m.vy = 95;
              this.enemies.push(m);
            },
          });
        }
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
        // A solo pilot is resupplied sooner than a full squad.
        this.bossSupply = [22, 26, 28, 30][Math.min(3, this.playerCount - 1)];
        this.startWave({ at: this.time, type: 'supply' });
      }
    }
    // Late missions spring a mid-flight elite guard once, halfway through the waves.
    if (!this.miniSpawned && !this.bossSpawned && this.levelIndex >= 2 && this.waveIndex >= Math.ceil(waves.length / 2)) {
      this.miniSpawned = true;
      const mini = makeEnemy(this, 'blimp', W / 2, -160);
      mini.elite = true;
      mini.hp = Math.round(mini.hp * 2.5);
      mini.maxHp = mini.hp;
      mini.mode = 'cross';
      mini.vy = 42;
      mini.vx = 0;
      this.enemies.push(mini);
      this.raiseBanner('Mini-boss');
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
        this.boss = makeBoss(this.level.boss, this.playerCount, this.levelIndex, power, this.diffSpec.bossHp);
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
    if (this.blastT > 0) {
      this.blastT -= dt;
      this.bombKillsMax = Math.max(this.bombKillsMax, this.blastKills);
    }
    this.flash = Math.max(0, this.flash - dt);
    for (const b of this.beams) b.life -= dt;
    this.beams = this.beams.filter((b) => b.life > 0);
    // Formation groups remember how hurt the squad was when they arrived.
    for (const e of this.enemies) {
      if (e.group !== undefined && !this.groupHitBase.has(e.group)) this.groupHitBase.set(e.group, this.hitsTaken);
    }
    this.runSchedule(dt);
    for (const s of this.ships) this.stepShip(s, inputs[s.slot], dt);
    // Formation flight: pairs holding close together for five seconds earn a bounty bonus.
    let paired = false;
    for (let i = 0; i < this.ships.length; i++) {
      for (let j = i + 1; j < this.ships.length; j++) {
        const a = this.ships[i];
        const b = this.ships[j];
        if (!a.alive || !b.alive || !a.present || !b.present) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < 170) paired = true;
        // Friendly ships shoulder each other aside when they stack up.
        if (d > 0.01 && d < 56) {
          const push = ((56 - d) / 56) * 90 * dt;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
        }
      }
    }
    this.formT = paired ? this.formT + dt : 0;
    this.formationOn = this.formT >= 5;
    this.stepRevives(dt);
    this.stepBullets(dt);
    // A time-brake pickup slows the enemy sky; player bullets keep full speed.
    const edt = this.brakeT > 0 ? dt * 0.7 : dt;
    if (this.brakeT > 0) this.brakeT -= dt;
    for (const e of this.enemies) if (!e.dead) updateEnemy(this, e, edt);
    for (const e of this.enemies) {
      if (e.dead || !e.prox) continue;
      const near = this.nearestShip(e.x, e.y);
      if (near && (near.x - e.x) ** 2 + (near.y - e.y) ** 2 < 90 * 90) this.damageEnemy(e, 1e6, near.slot);
    }
    if (this.boss && !this.boss.dying) updateBoss(this, this.boss, this.brakeT > 0 ? dt * 0.85 : dt);
    this.stepBossPhase();
    this.stepHostiles(edt);
    this.stepLasers(edt);
    this.stepPickups(dt);
    this.collideBodies();
    this.separateEnemies(dt);
    if (this.levelIndex === 4) {
      this.meteorT -= dt;
      if (this.meteorT <= 0) {
        this.meteorT = range(this.rng, 6, 11);
        const m = makeEnemy(this, 'mine', range(this.rng, 150, W - 150), -60);
        m.mode = 'leave';
        m.vy = 520;
        m.vx = range(this.rng, -60, 60);
        this.enemies.push(m);
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.stepBossDeath(dt);
    this.checkFailed();
  }

  /** The most hurt pilot still on the field, for enemy-aggro choices. */
  lowestHullShip(): Ship | null {
    let best: Ship | null = null;
    for (const s of this.ships) {
      if (!s.alive || s.absent >= PARK_AFTER) continue;
      if (!best || s.hull < best.hull) best = s;
    }
    return best;
  }

  /** The highest scorer still on the field; boss guns mostly shoot at them. */
  topScorer(): Ship | null {
    let best: Ship | null = null;
    for (const s of this.ships) {
      if (!s.alive || s.absent >= PARK_AFTER) continue;
      if (!best || s.score > best.score) best = s;
    }
    return best;
  }

  /** Sideways arctic gust strength right now; zero in other skies. */
  windGust(): number {
    return this.level.theme === 'arctic' ? Math.sin(this.time * 0.35) * 70 : 0;
  }

  private separateEnemies(dt: number): void {
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead || a.kind === 'supply') continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.dead || b.kind === 'supply') continue;
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        const minDist = (a.r + b.r) * 0.6;
        if (dist >= minDist) continue;
        if (dist < 0.01) {
          dx = 1;
          dy = 0;
          dist = 1;
        }
        const push = ((minDist - dist) / 2) * Math.min(1, dt * 3) * (dx / dist);
        const pushY = ((minDist - dist) / 2) * Math.min(1, dt * 3) * (dy / dist);
        // Anchored craft (sine/drift) are pushed by their anchor, not their body.
        if (a.mode === 'sine' || a.mode === 'drift') a.ax -= push;
        else { a.x -= push; a.y -= pushY; }
        if (b.mode === 'sine' || b.mode === 'drift') b.ax += push;
        else { b.x += push; b.y += pushY; }
      }
    }
  }

  private stepShip(s: Ship, input: PilotInput | undefined, dt: number): void {
    s.hitDirT = Math.max(0, s.hitDirT - dt);
    const present = !!input && input.present;
    let wantBomb = !!input && input.bomb;

    if (present && input) {
      if (s.absent > 0) {
        const near = Math.hypot(input.x - s.liftX, input.y - s.liftY) < 170;
        // Lifting a Piece and setting it straight back is the bomb gesture.
        if (input.piece && s.absent >= 0.12 && s.absent <= (input.bombMax ?? 0.55) && near) wantBomb = true;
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
      if (input.piece && s.loadout.bombs > 0 && !this.tipsSeen.has('piecebomb')) {
        this.tipsSeen.add('piecebomb');
        this.raiseBanner('Lift and set your arrow down to bomb');
      }
      const aimLim = input.aimLimit ?? MAX_AIM;
      // A full-circle limit wraps instead of clamping, so a jet can be rotated
      // through 360 degrees and fire in any direction, even back down the sky.
      s.aim = aimLim >= Math.PI ? wrapAngle(input.aim) : clamp(input.aim, -aimLim, aimLim);
      // Assist: bend the guns a little toward the nearest threat inside the cone.
      if (input.assist) {
        let bestD = 750 * 750;
        let snap = 0;
        for (const e of this.enemies) {
          if (e.dead || e.kind === 'supply') continue;
          const d2 = (e.x - s.x) ** 2 + (e.y - s.y) ** 2;
          if (d2 >= bestD) continue;
          let want = Math.atan2(e.x - s.x, -(e.y - s.y));
          want = clamp(want, -aimLim, aimLim);
          let diff = want - s.aim;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) < 0.6) {
            bestD = d2;
            snap = diff;
          }
        }
        if (bestD < 750 * 750) s.aim += snap * 0.35;
      }
      s.absent = 0;
    } else {
      s.absent += dt;
      s.vx *= 0.9;
    }
    s.present = present;
    s.invuln = Math.max(0, s.invuln - dt);
    s.warp = Math.max(0, s.warp - dt);
    s.bombCd = Math.max(0, s.bombCd - dt);
    s.popT = Math.max(0, s.popT - dt);
    s.ghostT = Math.max(0, s.ghostT - dt);
    s.lanceT = Math.max(0, s.lanceT - dt);
    s.scoreMultT = Math.max(0, s.scoreMultT - dt);
    if (s.alive) s.crateTimer += dt;
    s.hitT = Math.max(0, s.hitT - dt);
    s.kick = Math.max(0, s.kick - dt * 6);
    s.muzzleT = Math.max(0, s.muzzleT - dt);
    s.overheatT = Math.max(0, s.overheatT - dt);
    if (s.comboT > 0) {
      s.comboT -= dt;
      if (s.comboT <= 0) s.combo = 0;
    }
    if (s.alive && !this.hasTargets()) s.heatT = Math.max(0, s.heatT - dt * 2);
    // A bomb request stays buffered for a little over a second, so a press
    // during warp-in still fires the moment the ship can act.
    // Assist: a gentle nudge away from close threats, and a bomb when one gets too close.
    if (input?.assist && s.alive && present) {
      for (const e of this.enemies) {
        if (e.dead || e.kind === 'supply') continue;
        const dx = s.x - e.x;
        const dy = s.y - e.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 40 * 40 && s.loadout.bombs > 2) s.pendingBomb = Math.max(s.pendingBomb, 0.25);
        else if (d2 < 80 * 80 && dy > 0) s.x += (Math.sign(dx) || 1) * 200 * dt;
      }
      for (const h of this.hostiles) {
        const dx = s.x - h.x;
        const dy = s.y - h.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 34 * 34 && s.loadout.bombs > 2) s.pendingBomb = Math.max(s.pendingBomb, 0.25);
        else if (d2 < 70 * 70 && (h.vx * dx + h.vy * dy < 0 || dy > 0)) s.x += (Math.sign(dx) || 1) * 260 * dt;
      }
    }
    if (wantBomb) s.pendingBomb = 1.2;
    else if (s.alive) s.pendingBomb = Math.max(0, s.pendingBomb - dt);

    if (!s.alive) {
      s.pendingBomb = 0;
      if (s.respawn > 0) {
        s.respawn -= dt;
        if (s.respawn <= 0) {
          // Death costs the whole build: respawn flies a factory-fresh arrow.
          // (A co-op revive before this point keeps the build — that is its reward.)
          s.loadout = newLoadout();
          s.ghostT = 0;
          s.lanceT = 0;
          s.scoreMultT = 0;
          s.ablative = false;
          s.flakCd = 0;
          s.teslaCd = 0.8;
          s.alive = true;
          s.hull = maxHull(s.loadout);
          s.shield = s.loadout.shield;
          s.invuln = 3 + 0.35 * s.loadout.veteran;
          s.reserveSpent = false;
          this.events.push({ t: 'respawn', x: s.x, y: s.y, slot: s.slot });
        }
      } else if (this.reserves > 0) {
        this.reserves--;
        s.reserveSpent = true;
        s.respawn = 3;
      }
      return;
    }

    if (s.absent >= PARK_AFTER || s.warp > 0) return;

    if (s.shield < s.loadout.shield) {
      s.shieldTimer += dt;
      // Better shield rigs recharge sooner; a bulwark at full hull sooner still.
      const bulwark = s.loadout.shield >= 3 && s.loadout.armor >= 2 && s.hull >= maxHull(s.loadout);
      const threshold = bulwark ? 5.5 : Math.max(5, 11 - 0.6 * s.loadout.shield);
      if (s.shieldTimer > threshold) {
        s.shield++;
        s.shieldTimer = 0;
        if (s.shield >= s.loadout.shield) this.events.push({ t: 'shieldFull', x: s.x, y: s.y, slot: s.slot });
      }
    }

    if (s.bombCharge > 0) {
      s.bombCharge -= dt;
      if (s.bombCharge <= 0 && s.loadout.bombs > 0) {
        s.bombCd = 0.5;
        this.smartBomb(s);
      }
    } else if (s.pendingBomb > 0 && s.bombCd <= 0 && s.loadout.bombs > 0) {
      // A bomb pressed on an empty sky is kept, not spent. Otherwise it warns
      // for a beat (so the squad can brace) and then detonates.
      s.pendingBomb = 0;
      if (this.hasTargets()) {
        s.bombCharge = 0.15;
        this.events.push({ t: 'bombWarn', x: s.x, y: s.y, slot: s.slot });
      }
    }
    this.fireGuns(s, dt);
    this.stepSpecials(s, dt);
  }

  /** An ally holding station beside a wreck channels a revive back into the fight. */
  private stepRevives(dt: number): void {
    for (const down of this.ships) {
      if (down.alive) {
        down.revive = 0;
        continue;
      }
      if (this.revivesUsed >= 2) {
        down.revive = 0;
        continue;
      }
      let helper: Ship | null = null;
      for (const s of this.ships) {
        if (s === down || !this.inPlay(s)) continue;
        if ((s.x - down.x) ** 2 + (s.y - down.y) ** 2 < 90 * 90) {
          helper = s;
          break;
        }
      }
      if (!helper) {
        down.revive = Math.max(0, down.revive - dt * 2);
        continue;
      }
      const helping = helper;
      down.revive = Math.min(1, down.revive + dt);
      if (down.revive < 1) continue;
      down.revive = 0;
      down.alive = true;
      down.hull = 1;
      down.shield = 0;
      down.shieldTimer = 0;
      down.respawn = 0;
      down.invuln = Math.max(down.invuln, 2);
      if (down.reserveSpent) {
        this.reserves++;
        down.reserveSpent = false;
      }
      this.revivesUsed++;
      helping.revivesGiven++;
      this.killFeed = { text: `${this.callsign(helping.slot)} saved ${this.callsign(down.slot)}!`, until: this.time + 3 };
      this.events.push({ t: 'revive', x: down.x, y: down.y, slot: down.slot });
    }
  }

  /** Crossing two thirds and one third of the boss hull announces a new phase. */
  private stepBossPhase(): void {
    const b = this.boss;
    if (!b || b.dying || b.entering) return;
    const frac = bossHealth(b);
    const phase = frac < 0.34 ? 2 : frac < 0.67 ? 1 : 0;
    if (phase > this.bossPhase) {
      this.bossPhase = phase;
      this.events.push({ t: 'bossPhase', x: b.x, y: b.y, phase });
      // Damaged flagships jury-rig one lost part back into service at the last phase.
      if (phase === 2 && b.kind === 'carrier') {
        const gun = b.parts.find((p) => p.kind === 'gun' && !p.alive);
        if (gun) { gun.alive = true; gun.hp = gun.maxHp * 0.4; }
      }
      if (phase === 2 && b.kind === 'leviathan') {
        const pod = b.parts.find((p) => p.kind === 'pod' && !p.alive);
        if (pod) { pod.alive = true; pod.hp = pod.maxHp * 0.4; }
      }
    }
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
    if (l.nova > 0 && this.modifier !== 'pacifist') {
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
        this.events.push({ t: 'nova', x: s.x, y: s.y, slot: s.slot });
      }
    }
    // Flak Cannon: a slow bursting shell lobbed where the nose points.
    if (l.flak > 0 && this.modifier !== 'pacifist') {
      s.flakCd -= dt;
      if (s.flakCd <= 0) {
        s.flakCd = Math.max(0.9, 1.6 - 0.07 * l.flak);
        const dx = Math.sin(s.aim);
        const dy = -Math.cos(s.aim);
        this.bullets.push({
          x: s.x + dx * 30, y: s.y + dy * 30, vx: dx * 850, vy: dy * 850,
          damage: 6 + 2 * l.flak, owner: s.slot, kind: 'flak', life: 0.55, splash: 1 + Math.floor(l.flak / 2), struck: [],
        });
        this.events.push({ t: 'flak', x: s.x, y: s.y, slot: s.slot });
      }
    }
    // Tesla Arc: lightning leaps to the nearest foe, then hops to its neighbours.
    if (l.tesla > 0 && this.modifier !== 'pacifist') {
      s.teslaCd -= dt;
      if (s.teslaCd <= 0) {
        s.teslaCd = Math.max(0.7, 1.2 - 0.05 * l.tesla);
        const hops = 1 + Math.floor(l.tesla / 2);
        let fromX = s.x;
        let fromY = s.y - 20;
        let dmg = 5 + 2 * l.tesla;
        const zapped = new Set<Enemy>();
        for (let hop = 0; hop < hops; hop++) {
          let best: Enemy | null = null;
          let bd = (hop === 0 ? 540 : 290) ** 2;
          for (const e of this.enemies) {
            if (e.dead || e.kind === 'supply' || zapped.has(e)) continue;
            const dd = (e.x - fromX) ** 2 + (e.y - fromY) ** 2;
            if (dd < bd) {
              bd = dd;
              best = e;
            }
          }
          if (!best) break;
          zapped.add(best);
          this.events.push({ t: 'tesla', x: fromX, y: fromY, x2: best.x, y2: best.y, slot: s.slot });
          this.damageEnemy(best, dmg, s.slot);
          fromX = best.x;
          fromY = best.y;
          dmg *= 0.65;
        }
      }
    }
    const beamRank = Math.max(l.beam, s.lanceT > 0 ? 1 : 0);
    if (beamRank > 0 && this.modifier !== 'pacifist') {
      s.beamCd -= dt;
      if (s.beamCd <= 0) {
        s.beamCd = 0.5;
        this.fireBeam(s, beamRank);
      }
    }
    if (l.drones >= 2) {
      // A trained wingman pair pulses one incoming round away every few seconds.
      s.recallCd -= dt;
      if (s.recallCd <= 0) {
        s.recallCd = 6;
        let best: Hostile | null = null;
        let bd = 220 * 220;
        for (const h of this.hostiles) {
          if (h.kind !== 'orb' && h.kind !== 'tracer') continue;
          const dd = (h.x - s.x) ** 2 + (h.y - s.y) ** 2;
          if (dd < bd) {
            bd = dd;
            best = h;
          }
        }
        if (best) {
          best.life = 0;
          this.events.push({ t: 'intercept', x: best.x, y: best.y, slot: s.slot });
        }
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
          this.events.push({ t: 'intercept', x: best.x, y: best.y, slot: s.slot });
        }
      }
    }
  }

  private fireBeam(s: Ship, beamRank: number): void {
    const range = 540 + 22 * beamRank;
    const cone = 0.16 + 0.008 * beamRank;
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
    const hits = cands.slice(0, 1 + Math.floor(beamRank / 4));
    if (!hits.length) return;
    const dmg = 4 + 1.5 * beamRank;
    // The lance leaves the nose along the aim, wherever the jet is pointing.
    const noseX = s.x + Math.sin(s.aim) * 44;
    const noseY = s.y - Math.cos(s.aim) * 44;
    for (const h of hits) {
      if (h.enemy) this.damageEnemy(h.enemy, dmg, s.slot);
      if (h.part) this.damagePart(h.part, dmg, s.slot);
      this.beams.push({ x1: noseX, y1: noseY, x2: h.x, y2: h.y, life: 0.16, slot: s.slot });
    }
    this.events.push({ t: 'laser', x: noseX, y: noseY });
  }

  private hasTargets(): boolean {
    if (this.boss && !this.boss.entering && !this.boss.dying) return true;
    return this.enemies.some((e) => e.kind !== 'supply' && e.y > -30 && e.x > -30 && e.x < W + 30);
  }

  private fireGuns(s: Ship, dt: number): void {
    s.fireCd -= dt;
    s.missileCd -= dt;
    s.droneCd -= dt;
    // Pacifist skies score grazes and crates only: no guns at all.
    if (this.modifier === 'pacifist') return;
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
        side: dx !== 0,
        heavy: l.cannon >= 5,
      });
      s.shotsFired++;
      s.muzzleT = 0.06;
      if (l.cannon >= 5) s.kick = 1;
    };

    if (s.fireCd <= 0) {
      const baseInterval = 0.135 / (1 + 0.13 * l.rate);
      s.fireCd = s.overheatT > 0 ? baseInterval * 1.6 : baseInterval;
      s.heatT += baseInterval;
      if (s.heatT > 4 && s.overheatT <= 0) {
        s.overheatT = 1;
        s.heatT = 0;
      }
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
      this.events.push({ t: 'shot', x: s.x, y: s.y, slot: s.slot, cannon: l.cannon, rate: l.rate });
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
        s.shotsFired++;
      }
    }

    if (l.missiles > 0 && s.missileCd <= 0) {
      s.missileCd = 1.5;
      // The rack holds a bounded number in flight at once.
      const racked = this.bullets.filter((x) => x.owner === s.slot && x.kind === 'missile').length;
      const volley = racked < l.missiles + 1 ? l.missiles : 0;
      for (let i = 0; i < volley; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        this.bullets.push({
          x: s.x + side * (30 + Math.floor(i / 2) * 14), y: s.y, vx: side * 260, vy: -260,
          damage: 5 + 0.4 * l.missiles, owner: s.slot, kind: 'missile', life: 2.6, splash: l.splash, struck: [],
        });
        s.shotsFired++;
      }
      if (volley > 0) this.events.push({ t: 'missile', x: s.x, y: s.y, slot: s.slot });
    }

    if (l.drones > 0 && s.droneCd <= 0) {
      s.droneCd = 0.28;
      const jammed = this.enemies.some((e) => e.jam && !e.dead && (e.x - s.x) ** 2 + (e.y - s.y) ** 2 < 220 * 220);
      for (const [dx, dy] of jammed ? [] : droneOffsets(l.drones)) {
        // Wingman rounds angle toward the nearest ship ahead, leading it a little.
        let lead = 0;
        let bd = 800 * 800;
        for (const e of this.enemies) {
          if (e.dead || e.kind === 'supply' || e.y > s.y - 40) continue;
          const ddx = e.x - (s.x + dx);
          const ddy = e.y - s.y;
          const dd = ddx * ddx + ddy * ddy;
          if (dd < bd) {
            bd = dd;
            lead = clamp(ddx * 0.6, -260, 260);
          }
        }
        this.bullets.push({ x: s.x + dx, y: s.y + dy, vx: lead, vy: -1300, damage: 1.1, owner: s.slot, kind: 'drone', life: 1.2, splash: l.splash, struck: [] });
        s.shotsFired++;
      }
    }
  }

  private smartBomb(s: Ship): void {
    if (this.modifier === 'pacifist') return;
    const rich = s.loadout.bombs >= 5;
    const yieldMult = 1 + 0.15 * Math.max(0, s.loadout.bombs - 2);
    s.loadout.bombs--;
    this.bombsUsed++;
    this.blastT = 0.6;
    this.blastKills = 0;
    if (rich) s.shield = Math.min(s.loadout.shield, s.shield + 1);
    s.invuln = Math.max(s.invuln, 1.8);
    this.flash = 0.45;
    this.events.push({ t: 'bomb', x: s.x, y: s.y, slot: s.slot });
    this.hostiles = [];
    this.lasers = [];
    for (const e of this.enemies) {
      if (e.kind !== 'supply' && e.y > -60) this.damageEnemy(e, BOMB_DAMAGE * yieldMult, s.slot);
    }
    if (this.boss && !this.boss.entering && !this.boss.dying) {
      const alive = this.boss.parts.filter((p) => p.alive);
      for (const p of alive) this.damagePart(p, ((BOMB_DAMAGE * 2) / alive.length) * yieldMult, s.slot);
    }
  }

  private stepBullets(dt: number): void {
    // Spatial grid: each enemy registers in every cell its disc (plus bullet reach) touches,
    // so a bullet only ever tests the handful of enemies sharing its cell.
    const CELL = 140;
    const grid = new Map<string, Enemy[]>();
    for (const e of this.enemies) {
      if (e.dead || e.kind === 'supply') continue;
      const reach = e.r + 10;
      const x0 = Math.floor((e.x - reach) / CELL);
      const x1 = Math.floor((e.x + reach) / CELL);
      const y0 = Math.floor((e.y - reach) / CELL);
      const y1 = Math.floor((e.y + reach) / CELL);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cy = y0; cy <= y1; cy++) {
          const key = `${cx},${cy}`;
          const bucket = grid.get(key);
          if (bucket) bucket.push(e);
          else grid.set(key, [e]);
        }
      }
    }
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
      if (b.life > 0) this.hitTargets(b, grid, CELL);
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

  /** Side barrels lose bite at range; point-blank fire hits harder. */
  private rangeScaled(b: Bullet, tx: number, ty: number): number {
    const owner = this.ship(b.owner);
    if (!owner) return b.damage;
    const dist = Math.hypot(tx - owner.x, ty - owner.y);
    let dmg = b.damage;
    if (b.side && dist > 700) dmg *= 0.7;
    if (dist < 160) dmg *= 1.25;
    return dmg;
  }

  private hitTargets(b: Bullet, grid?: Map<string, Enemy[]>, cell = 140): void {
    const candidates = grid ? (grid.get(`${Math.floor(b.x / cell)},${Math.floor(b.y / cell)}`) ?? []) : this.enemies;
    for (const e of candidates) {
      if (e.dead || e.kind === 'supply') continue;
      if (b.struck?.includes(e.id)) continue;
      const reach = e.r + 8;
      if (Math.abs(e.x - b.x) > reach || Math.abs(e.y - b.y) > reach) continue;
      if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 > reach * reach || e.y < -20) continue;
      const dmg = this.rangeScaled(b, e.x, e.y);
      this.events.push({ t: 'hit', x: b.x, y: b.y, armored: SPECS[e.kind].size === 3, dmg, boss: false });
      this.damageEnemy(e, dmg, b.owner);
      const shooter = this.ship(b.owner);
      if (shooter) shooter.hitsLanded++;
      if (b.kind === 'missile') {
        // Missiles burst on impact, catching whatever huddles beside the hit.
        for (const m of [...this.enemies]) {
          if (m === e || m.dead || m.kind === 'supply') continue;
          if ((m.x - b.x) ** 2 + (m.y - b.y) ** 2 < 34 * 34) this.damageEnemy(m, dmg * 0.35, b.owner);
        }
      }
      this.splashBurst(b.x, b.y, b.splash ?? 0, dmg, b.owner, e);
      if (b.kind === 'flak') this.events.push({ t: 'flakBurst', x: b.x, y: b.y });
      if ((b.pierce ?? 0) > 0) {
        b.pierce = (b.pierce ?? 0) - 1;
        (b.struck ??= []).push(e.id);
        return;
      }
      b.life = 0;
      return;
    }
    const boss = this.boss;
    if (boss && !boss.entering && !boss.dying) {
      for (const p of boss.parts) {
        if (!p.alive || (p.x - b.x) ** 2 + (p.y - b.y) ** 2 > (p.r + 8) ** 2) continue;
        b.life = 0;
        const armored = p.kind === 'core' && coreArmored(boss);
        let dmg = this.rangeScaled(b, p.x, p.y) * (armored ? 0.35 : 1);
        const annihilator = this.ship(b.owner);
        if (annihilator && annihilator.loadout.cannon >= 5 && annihilator.loadout.power >= 3) dmg *= 1.1;
        this.events.push({ t: 'hit', x: b.x, y: b.y, armored: true, dmg, boss: true });
        this.damagePart(p, dmg, b.owner);
        const shooter = this.ship(b.owner);
        if (shooter) shooter.hitsLanded++;
        this.splashBurst(b.x, b.y, b.splash ?? 0, dmg, b.owner, p);
        return;
      }
    }
    this.hitHostile(b);
  }

  /** Rounds can down enemy rockets and bombs; heavy rounds punch through tracers. */
  private hitHostile(b: Bullet): void {
    const heavy = b.heavy || b.kind === 'heavy';
    for (let i = 0; i < this.hostiles.length; i++) {
      const h = this.hostiles[i];
      const shootable = h.kind === 'bomb' || h.kind === 'rocket' || (heavy && (h.kind === 'tracer' || h.kind === 'orb'));
      if (!shootable) continue;
      const reach = h.r + 10;
      if ((h.x - b.x) ** 2 + (h.y - b.y) ** 2 > reach * reach) continue;
      const shooter = this.ship(b.owner);
      if (shooter) shooter.hitsLanded++;
      this.hostiles.splice(i, 1);
      if (h.kind === 'bomb') {
        // A shot-down bomb goes off where it hangs: full blast, both ways.
        this.events.push({ t: 'explosion', x: h.x, y: h.y, size: 2 });
        for (const s of this.ships) {
          const blastR = 105 * (s.loadout.armor >= 2 ? 0.75 : 1);
          if ((s.x - h.x) ** 2 + (s.y - h.y) ** 2 < blastR * blastR) this.hurt(s, 'bomb');
        }
        for (const e of [...this.enemies]) {
          if (!e.dead && e.kind !== 'supply' && (e.x - h.x) ** 2 + (e.y - h.y) ** 2 < 105 * 105) this.damageEnemy(e, BOMB_DAMAGE, b.owner);
        }
      } else {
        this.events.push({ t: 'hit', x: b.x, y: b.y, armored: false });
        if (!heavy) b.life = 0;
      }
      return;
    }
  }

  /** Counts a kill toward the mission's side objective, when it matches. */
  private progressObjective(e: Enemy): void {
    const obj = this.objective;
    if (!obj || obj.done) return;
    const hit =
      (obj.kind === 'bomber' && e.kind === 'bomber') ||
      (obj.kind === 'rush' && e.kind === 'jet' && e.mode === 'leave' && e.vy > 400) ||
      (obj.kind === 'formation' && (e.mode === 'formation' || e.mode === 'dive'));
    if (!hit) return;
    obj.left--;
    if (obj.left <= 0) {
      obj.done = true;
      this.spawnPickup('repair', e.x, e.y);
      this.raiseBanner('Objective met — crate away');
    }
  }

  /** Escort objectives pay when a supply plane crosses the whole sky alive. */
  supplyCrossed(x: number, y: number): void {
    const obj = this.objective;
    if (!obj || obj.done || obj.kind !== 'escort') return;
    obj.left = 0;
    obj.done = true;
    this.spawnPickup('repair', x, y);
    this.raiseBanner('Escort complete — crate away');
  }

  private damageEnemy(e: Enemy, damage: number, owner: number): void {
    if (e.dead) return;
    if (this.modifier === 'glasscannon') damage *= 2;
    const dealer = this.ship(owner);
    if (dealer && damage > 0) dealer.dmgDealt += damage;
    const prevBy = e.lastHitBy;
    const prevAt = e.lastHitAt;
    e.lastHitBy = owner;
    e.lastHitAt = this.time;
    if ((e.shield ?? 0) > 0 && damage > 0) {
      const absorbed = Math.min(damage, e.shield!);
      e.shield = (e.shield ?? 0) - absorbed;
      damage -= absorbed;
      e.flash = 0.07;
      if (damage <= 0) return;
    }
    e.hp -= damage;
    e.flash = 0.07;
    if (e.hp > 0) return;
    if (e.phoenix && !e.phoenixUsed) {
      e.phoenixUsed = true;
      e.hp = Math.max(1, Math.round(e.maxHp * 0.3));
      e.flash = 0.2;
      return;
    }
    e.dead = true;
    if (this.blastT > 0) this.blastKills++;
    const killerShip = this.ship(owner);
    const scoreBefore = killerShip?.score ?? 0;
    const spec = SPECS[e.kind];
    const ship = this.ship(owner);
    let killCombo = 0;
    if (ship) {
      ship.combo = this.time - ship.lastKillAt <= 1.5 ? ship.combo + 1 : 1;
      ship.maxCombo = Math.max(ship.maxCombo, ship.combo);
      ship.lastKillAt = this.time;
      ship.comboT = 1.5;
      ship.popT = 0.25;
      killCombo = ship.combo;
      const comboMult = 1 + 0.05 * Math.min(ship.combo - 1, 10);
      const bounty = (e.golden ? 1000 : spec.score) * (e.elite ? 2 : 1);
      const haloMult = ship.scoreMultT > 0 ? 2 : 1;
      const soloMult = this.playerCount === 1 ? 1.25 : 1;
      const lowMult = ship.y > H - 140 ? 1.25 : 1;
      const formMult = this.formationOn ? 1.1 : 1;
      const gained = this.modifier === 'pacifist' ? 0 : Math.round(bounty * (1 + 0.15 * ship.loadout.greed) * comboMult * this.diffSpec.scoreMult * haloMult * soloMult * lowMult * formMult);
      ship.score += gained;
      ship.breakdown.kills += gained;
      ship.kills++;
      ship.kindKills[e.kind] = (ship.kindKills[e.kind] ?? 0) + 1;
      if (spec.size >= 2) this.killFeed = { text: `${this.callsign(owner)} downed ${e.kind} +${bounty}`, until: this.time + 3 };
      else if (ship.combo === 5 && !ship.milestones?.has('combo5')) {
        ship.milestones?.add('combo5');
        this.killFeed = { text: `${this.callsign(owner)} is on a 5x tear!`, until: this.time + 2.5 };
      }
    if (e.golden) this.goldenKilled = true;
    this.progressObjective(e);
      if (spec.size >= 3 && ship.crateTimer > 45) {
        ship.crateTimer = 0;
        this.spawnPickup(this.randomUpgradeKind(), e.x, e.y);
      }
      // A pilot who wounded the enemy within three seconds shares the bounty.
      if (prevBy >= 0 && prevBy !== owner && this.time - prevAt <= 3) {
        const other = this.ship(prevBy);
        if (other) {
          const assistGain = Math.round(bounty * 0.25 * this.diffSpec.scoreMult);
          other.score += assistGain;
          other.breakdown.bonus += assistGain;
        }
      }
      if (ship.loadout.lucky > 0 && this.rng() < 0.025 * ship.loadout.lucky) this.spawnPickup('repair', e.x, e.y);
    }
    if (e.group !== undefined && ship) {
      const left = this.enemies.some((m) => m.group === e.group && !m.dead);
      const base = this.groupHitBase.get(e.group);
      if (!left && base !== undefined && this.hitsTaken === base) {
        ship.score += 500;
        ship.breakdown.bonus += 500;
        this.perfects++;
        this.events.push({ t: 'perfect', x: e.x, y: e.y, slot: ship.slot });
      }
    }
    if (e.leader && e.group !== undefined) {
      for (const m of this.enemies) if (m.group === e.group && !m.dead && m !== e) { m.mode = 'leave'; m.vy = 260; }
    }
    if (e.split) {
      for (const off of [-34, 34]) {
        const d = makeEnemy(this, 'drone', e.x + off, e.y + 10);
        d.mode = 'leave';
        d.vy = 230;
        this.enemies.push(d);
      }
    }
    if (e.kind === 'blimp') {
      for (const off of [-50, 50]) {
        const m = makeEnemy(this, 'mine', e.x + off, e.y + 70);
        m.mode = 'drift';
        m.ax = m.x;
        m.vy = 120;
        this.enemies.push(m);
      }
    }
    this.events.push({ t: 'explosion', x: e.x, y: e.y, size: spec.size, combo: killCombo, score: killerShip ? Math.max(0, killerShip.score - scoreBefore) : 0 });
    if (e.kind === 'mine') {
      const burstSpeed = Math.max(200, 250 - 15 * (this.playerCount - 1));
      for (let i = 0; i < 8; i++) this.fire(e.x, e.y, (i / 8) * Math.PI * 2 + e.seed, burstSpeed, 'tracer');
      // Mines chain: a neighbour caught in the blast goes up with it.
      for (const m of [...this.enemies]) {
        if (m !== e && !m.dead && m.kind === 'mine' && (m.x - e.x) ** 2 + (m.y - e.y) ** 2 < 90 * 90) this.damageEnemy(m, 1e6, owner);
      }
    }
    const dropRate = spec.dropChance * (this.modifier === 'crates' ? 1.8 : 1);
    if (this.rng() < dropRate) this.spawnPickup(this.randomUpgradeKind(), e.x, e.y);
  }

  private damagePart(p: BossPart, damage: number, owner: number): void {
    if (!p.alive || !this.boss) return;
    if (this.modifier === 'glasscannon') damage *= 2;
    const prevBy = p.lastHitBy ?? -1;
    const prevAt = p.lastHitAt ?? -99;
    p.lastHitBy = owner;
    p.lastHitAt = this.time;
    if (p === this.taggedPart && this.time <= this.tagUntil) damage *= 1.05;
    if (p.kind === 'bay') p.disabledT = 5;
    p.hp -= damage;
    p.flash = 0.06;
    const ship = this.ship(owner);
    if (ship) {
      ship.bossDmg += damage;
      const partScore = Math.round(damage * this.diffSpec.scoreMult);
      ship.score += partScore;
      ship.breakdown.boss += partScore;
      ship.bossDamage += damage;
      ship.dmgDealt += damage;
    }
    if (p.hp > 0) {
      if (!this.taggedPart || this.time > this.tagUntil || !this.taggedPart.alive) {
        this.taggedPart = p;
        this.tagUntil = this.time + 5;
      }
      return;
    }
    p.hp = 0;
    p.alive = false;
    this.events.push({ t: 'explosion', x: p.x, y: p.y, size: 3 });
    if (ship) {
      const partKillScore = Math.round(1500 * this.diffSpec.scoreMult);
      ship.score += partKillScore;
      ship.breakdown.boss += partKillScore;
      ship.kills++;
      ship.popT = 0.25;
      if (prevBy >= 0 && prevBy !== owner && this.time - prevAt <= 3) {
        const other = this.ship(prevBy);
        if (other) {
          const partAssist = Math.round(1500 * 0.25 * this.diffSpec.scoreMult);
          other.score += partAssist;
          other.breakdown.bonus += partAssist;
        }
      }
      const streak = this.time - this.lastPartAt <= 5 ? this.partStreak + 1 : 1;
      this.partStreak = streak;
      this.lastPartAt = this.time;
      if (streak > 1) {
        const streakGain = Math.round(250 * (streak - 1) * this.diffSpec.scoreMult);
        ship.score += streakGain;
        ship.breakdown.bonus += streakGain;
      }
    }
    if (p.kind === 'jet' && this.boss.kind === 'aces') {
      const aliveJets = this.boss.parts.map((q, idx) => ({ q, idx })).filter(({ q }) => q.alive);
      if (aliveJets.length === 1) this.boss.name = aliveJets[0].idx === 0 ? 'LONE FANG ONE' : 'LONE FANG TWO';
    }
    const finished = this.boss.parts.every((q) => !q.alive) || p.kind === 'core';
    if (finished) {
      if (ship) ship.score += Math.round(500 * this.diffSpec.scoreMult);
      if (!this.bossHurt) for (const s of this.ships) s.score += Math.round(2000 * this.diffSpec.scoreMult);
      this.boss.dying = 0.001;
      this.hostiles = [];
      this.lasers = [];
      for (const e of this.enemies) if (e.kind !== 'supply') this.damageEnemy(e, 1e6, owner);
      // The wreck rains crates the squad can still grab during the outro.
      this.spawnPickup(this.randomUpgradeKind(), this.boss.x - 110, this.boss.y + 40);
      this.spawnPickup(this.randomUpgradeKind(), this.boss.x + 110, this.boss.y + 40);
      this.events.push({ t: 'bossDown' });
    } else {
      // Nearby escorts scatter when a part breaks; parts spring epic crates sometimes.
      for (const e of this.enemies) {
        if (!e.dead && e.kind !== 'supply' && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < 300 * 300) { e.mode = 'leave'; e.vy = 220; }
      }
      if (this.rng() < 0.2) this.spawnPickup(this.randomUpgradeKind(), p.x, p.y, this.rng() < Math.min(0.4, 0.15 + 0.05 * this.ngPlus));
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

  private hurt(s: Ship, source?: 'laser' | 'collision' | string, sx?: number, sy?: number): void {
    if (!this.inPlay(s) || s.invuln > 0) return;
    if (sx !== undefined && sy !== undefined) {
      s.hitDir = Math.atan2(sx - s.x, -(sy - s.y));
      s.hitDirT = 0.7;
    }
    if (this.boss && !this.boss.entering && !this.boss.dying) this.bossHurt = true;
    this.hitsTaken++;
    if (source) s.causes.push(source);
    if (s.shield > 0) {
      s.dmgTaken++;
      s.shield--;
      s.shieldTimer = 0;
      s.invuln = 1;
      s.hitT = 0.25;
      this.events.push({ t: 'shieldHit', x: s.x, y: s.y, slot: s.slot });
      if (!this.tipsSeen.has('shield')) {
        this.tipsSeen.add('shield');
        this.raiseBanner('Shield down — it recharges over time');
      }
      return;
    }
    if (source === 'laser' && s.loadout.armor >= 4) {
      // Laser plating turns a hull hit into a glancing blow.
      s.invuln = 0.5;
      return;
    }
    if (s.ablative) {
      s.ablative = false;
      s.invuln = 1.2;
      s.hitT = 0.25;
      this.events.push({ t: 'shieldHit', x: s.x, y: s.y, slot: s.slot });
      return;
    }
    s.hull--;
    s.dmgTaken++;
    if (!this.tipsSeen.has('hull')) {
      this.tipsSeen.add('hull');
      this.raiseBanner('Hull hit — repair crates patch you up');
    }
    s.crateStreak = 0;
    s.invuln = 1.7;
    s.hitT = 0.4;
    if (s.hull > 0) {
      this.events.push({ t: 'playerHit', x: s.x, y: s.y, slot: s.slot });
      return;
    }
    s.alive = false;
    s.respawn = 0;
    s.revive = 0;
    s.pendingBomb = 0;
    s.bombCharge = 0;
    s.deaths++;
    this.deathsTotal++;
    this.events.push({ t: 'playerDown', x: s.x, y: s.y, slot: s.slot });
    this.events.push({ t: 'explosion', x: s.x, y: s.y, size: 3 });
  }

  private stepHostiles(dt: number): void {
    const keep: Hostile[] = [];
    for (const h of this.hostiles) {
      h.life -= dt;
      if (h.kind === 'bomb') h.vy += 160 * dt;
      if (h.kind === 'rocket') h.vy += 560 * dt;
      const hs = this.diffSpec.hostileSpeed;
      h.x += h.vx * dt * hs;
      h.y += h.vy * dt * hs;

      let gone = false;
      for (const s of this.ships) {
        if (!this.inPlay(s)) continue;
        const hitR = h.r + SHIP_HIT_R;
        const d2 = (s.x - h.x) ** 2 + (s.y - h.y) ** 2;
        if (d2 < hitR * hitR) {
          if (h.kind === 'bomb') h.life = 0;
          else {
            this.hurt(s, h.kind, h.x, h.y);
            gone = true;
          }
          break;
        }
        // Inside the graze band the ship is a candidate; the bonus pays only
        // when the hostile leaves the band again without hitting.
        const band2 = (hitR + 14) * (hitR + 14);
        if (d2 < band2) {
          if (!(h.grazed?.includes(s.slot)) && !(h.near?.includes(s.slot))) (h.near ??= []).push(s.slot);
        } else if (h.near?.includes(s.slot)) {
          h.near = h.near.filter((slot) => slot !== s.slot);
          (h.grazed ??= []).push(s.slot);
          s.grazes++;
          s.score += 10;
          s.breakdown.bonus += 10;
          this.events.push({ t: 'graze', x: h.x, y: h.y, slot: s.slot });
        }
      }
      if (gone) continue;
      if (h.life <= 0) {
        if (h.kind === 'bomb') {
          this.events.push({ t: 'explosion', x: h.x, y: h.y, size: 2 });
          for (const s of this.ships) {
            const blastR = 105 * (s.loadout.armor >= 2 ? 0.75 : 1);
            if ((s.x - h.x) ** 2 + (s.y - h.y) ** 2 < blastR * blastR) this.hurt(s, 'bomb');
          }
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
        if (Math.abs(dx * uy - dy * ux) < l.width / 2 + SHIP_HIT_R * 0.6) this.hurt(s, 'laser', l.x + ux * 300, l.y + uy * 300);
      }
    }
    this.lasers = this.lasers.filter((l) => l.warn > 0 || l.active > 0);
  }

  private stepPickups(dt: number): void {
    const keep: Pickup[] = [];
    for (const p of this.pickups) {
      if (p.t < 11 && p.t + dt >= 11) this.events.push({ t: 'crateDrop', x: p.x, y: p.y });
      p.t += dt;
      p.vy += (100 - p.vy) * Math.min(1, dt * 2);
      p.vx *= 1 - Math.min(1, dt * 0.8);

      // Crates lean toward the nearest ship, gently: you still have to fly over and get them.
      const s = this.collectorNear(p);
      let pullX = 0;
      let pullY = 0;
      if (s) {
        const radius = s.loadout.magnet >= 10 ? 2000 : 260 + 38 * s.loadout.magnet;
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
      if (p.t <= 14 && p.y < H + 50) keep.push(p);
      else if (p.y >= H + 50 && !this.tipsSeen.has('missed')) {
        this.tipsSeen.add('missed');
        this.raiseBanner('Crates drift to you — fly to them');
      }
    }
    this.pickups = keep;
  }

  private collectorNear(p: Pickup): Ship | null {
    const nearest = (damagedOnly: boolean): Ship | null => {
      let best: Ship | null = null;
      let bd = Infinity;
      for (const s of this.ships) {
        if (!s.alive || !s.present || s.warp > 0) continue;
        if (damagedOnly && s.hull >= maxHull(s.loadout)) continue;
        const d = (s.x - p.x) ** 2 + (s.y - p.y) ** 2;
        if (d < bd) {
          bd = d;
          best = s;
        }
      }
      return best;
    };
    // A repair crate makes for a damaged pilot first; anyone else is a fallback.
    return p.kind === 'repair' ? (nearest(true) ?? nearest(false)) : nearest(false);
  }

  private tryCollect(p: Pickup): boolean {
    const s = this.collectorNear(p);
    const grab = GRAB_R + 9 * (s?.loadout.reach ?? 0) + (this.difficulty === 'cadet' ? 20 : 0);
    if (!s || (s.x - p.x) ** 2 + (s.y - p.y) ** 2 > grab * grab) return false;
    let kind = p.kind;
    if (kind === 'repair') {
      s.hull = Math.min(maxHull(s.loadout), s.hull + 1);
    } else if (kind === 'ghost') {
      s.ghostT = 6;
    } else if (kind === 'brake') {
      this.brakeT = 6;
    } else if (kind === 'lance') {
      s.lanceT = 12;
    } else if (kind === 'halo') {
      s.scoreMultT = 15;
    } else if (this.modifier === 'noupgrades') {
      s.score += 250;
      s.breakdown.bonus += 250;
    } else {
      // A crate is never wasted: a maxed upgrade turns into one this ship can still use.
      if (!canUpgrade(s.loadout, kind)) kind = this.randomUpgrade([s]) ?? kind;
      const applied = applyUpgrade(s.loadout, kind);
      if (!applied) {
        s.score += 500 + 100 * this.levelIndex;
        s.breakdown.bonus += 500 + 100 * this.levelIndex;
      }
      else if (kind === 'shield') s.shield = s.loadout.shield;
      else if (kind === 'armor') s.hull++;
      if (applied && p.epic) {
        if (!applyUpgrade(s.loadout, kind)) {
          const again = this.randomUpgrade([s]);
          if (again) applyUpgrade(s.loadout, again);
        }
      }
    }
    s.crateTimer = 0;
    if (kind !== 'repair') {
      s.crateStreak++;
      if (s.crateStreak >= 3) {
        s.crateStreak = 0;
        this.spawnPickup('repair', s.x, s.y);
      }
    }
    s.cratesTaken++;
    if (kind !== 'repair' && !this.tipsSeen.has('crate')) {
      this.tipsSeen.add('crate');
      this.raiseBanner('Crates upgrade you — fly through them');
    }
    if (kind !== 'repair') {
      const label = kind === 'ghost' ? 'Ghost' : kind === 'brake' ? 'Time Brake' : kind === 'lance' ? 'Lance' : kind === 'halo' ? 'Halo' : UPGRADES[kind].name;
      const earned = upgradeCount(s.loadout);
      const name = this.callsign(s.slot);
      if (earned >= 6 && !s.milestones?.has('wings')) {
        s.milestones?.add('wings');
        this.killFeed = { text: `${name} grew combat wings!`, until: this.time + 3 };
      } else if (earned >= 3 && !s.milestones?.has('loaded')) {
        s.milestones?.add('loaded');
        this.killFeed = { text: `${name} — locked and loaded!`, until: this.time + 3 };
      } else {
        this.killFeed = { text: `${name} grabbed ${label}${p.epic ? ' x2' : ''}`, until: this.time + 2.5 };
      }
    }
    s.score += 10;
    s.breakdown.bonus += 10;
    s.popT = 0.25;
    this.events.push({ t: 'pickup', x: s.x, y: s.y, slot: s.slot, kind, epic: p.epic });
    return true;
  }

  private collideBodies(): void {
    for (const s of this.ships) {
      if (!this.inPlay(s) || s.invuln > 0 || s.ghostT > 0) continue;
      for (const e of this.enemies) {
        if (e.dead || e.kind === 'supply') continue;
        if ((s.x - e.x) ** 2 + (s.y - e.y) ** 2 < (e.r * 0.72 + SHIP_HIT_R) ** 2) {
          // Heavy armour shrugs off rams; the other ship still takes the hit.
          if (s.loadout.armor < 3) this.hurt(s, e.kind, e.x, e.y);
          this.damageEnemy(e, SPECS[e.kind].size === 1 ? 1e6 : 20, s.slot);
          break;
        }
      }
      const b = this.boss;
      if (b && !b.dying) {
        for (const p of b.parts) {
          if (p.alive && (s.x - p.x) ** 2 + (s.y - p.y) ** 2 < (p.r * 0.8 + SHIP_HIT_R) ** 2) this.hurt(s, 'boss', p.x, p.y);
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
