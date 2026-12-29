// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.

export type UpgradeKey =
  | 'cannon' | 'rate' | 'power' | 'missiles' | 'shield' | 'armor' | 'magnet' | 'drones' | 'bombs'
  | 'pierce' | 'splash' | 'thrusters' | 'reach' | 'regen' | 'nova' | 'beam' | 'tailgun' | 'sidepods'
  | 'lucky' | 'greed' | 'scope' | 'flare' | 'bounty' | 'veteran' | 'flak' | 'tesla';

export type Loadout = Record<UpgradeKey, number>;

export type PickupKind = 'repair' | UpgradeKey | 'ghost' | 'brake' | 'lance' | 'halo';

export type EnemyKind =
  | 'scout' | 'fighter' | 'jet' | 'bomber' | 'blimp' | 'heli'
  | 'drone' | 'mine' | 'missile' | 'stealth' | 'supply';

export type BossKind = 'zeppelin' | 'colossus' | 'carrier' | 'aces' | 'leviathan';

export interface PilotInput {
  present: boolean;
  x: number;
  y: number;
  /** Radians away from straight up, positive is to the right. */
  aim: number;
  /** True for one step when the player asks for a smart bomb. */
  bomb: boolean;
  /** Widest lift-and-set-back window (seconds) this pilot accepts for a bomb. */
  bombMax?: number;
  /** Assist mode: the game nudges, dodges and bombs for this pilot. */
  assist?: boolean;
  /** Physical Pieces support the lift-and-set-back bomb gesture. */
  piece?: boolean;
  /** Per-pilot aim limit in radians; defaults to MAX_AIM. */
  aimLimit?: number;
}

export interface Ship {
  slot: number;
  x: number;
  y: number;
  vx: number;
  aim: number;
  loadout: Loadout;
  hull: number;
  shield: number;
  shieldTimer: number;
  alive: boolean;
  respawn: number;
  invuln: number;
  present: boolean;
  absent: number;
  liftX: number;
  liftY: number;
  warp: number;
  fireCd: number;
  missileCd: number;
  droneCd: number;
  tailCd: number;
  novaCd: number;
  beamCd: number;
  flareCd: number;
  regenTimer: number;
  score: number;
  kills: number;
  /** Rounds fired and rounds that struck home, for the end-of-mission sheet. */
  shotsFired: number;
  hitsLanded: number;
  /** Near misses that brushed past the hit radius without landing. */
  grazes: number;
  deaths: number;
  /** Hull damage dealt to boss parts, for the victory boss-share column. */
  bossDmg: number;
  /** Seconds until another smart bomb may be spent. */
  bombCd: number;
  /** Seconds a bomb request stays buffered while the ship cannot fire it. */
  pendingBomb: number;
  /** Revive channel progress on a wreck, 0 to 1. */
  revive: number;
  /** True while this downing holds a reserve revive may refund. */
  reserveSpent: boolean;
  /** Kill chain: kills inside the window raise the count and the payout. */
  combo: number;
  comboT: number;
  lastKillAt: number;
  /** Short-lived feel timers, in seconds or unit pulses. */
  popT: number;
  hitT: number;
  kick: number;
  muzzleT: number;
  /** Seconds until a warned smart bomb detonates. */
  bombCharge: number;
  heatT: number;
  overheatT: number;
  recallCd: number;
  /** Temporary pickup effects, in seconds. */
  ghostT: number;
  lanceT: number;
  scoreMultT: number;
  /** Reactive armour: one free hull hit until spent (armour rank 5). */
  ablative: boolean;
  /** Crates taken since the last hull hit, and seconds since the last crate. */
  crateStreak: number;
  crateTimer: number;
  kindKills: Partial<Record<EnemyKind, number>>;
  bossDamage: number;
  /** Crates collected this mission, and squadmates this pilot revived. */
  cratesTaken: number;
  revivesGiven: number;
  /** What has been hurting this ship, for the failure debrief. */
  causes: string[];
  /** Direction of the last hit (aim convention: 0 is up) and its fade timer. */
  hitDir: number;
  hitDirT: number;
  /** Where score came from this mission: kills, boss work, everything else. */
  breakdown: { kills: number; boss: number; bonus: number };
  dmgDealt: number;
  dmgTaken: number;
  maxCombo: number;
  /** Alternate-weapon cooldowns: bursting flak shells and the tesla arc. */
  flakCd: number;
  teslaCd: number;
  /** Optional custom pilot callsign, synced from the arrow profile. */
  callsign?: string;
  /** Level milestones announced this flight (prevents duplicate callouts). */
  milestones?: Set<string>;
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  owner: number;
  kind: 'shot' | 'heavy' | 'missile' | 'drone' | 'flak';
  life: number;
  /** Enemy ids this round has already pierced through. */
  pierce?: number;
  struck?: number[];
  /** Splash rank of the firing ship, carried with the round. */
  splash?: number;
  /** True for rounds from an off-centre barrel (range falloff applies). */
  side?: boolean;
  /** True for heavy rounds: they punch through one tracer or orb. */
  heavy?: boolean;
}

export interface Beam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  slot: number;
}

export interface Hostile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: 'orb' | 'tracer' | 'bomb' | 'rocket' | 'flak';
  life: number;
  /** Slots that have already grazed against this hostile. */
  grazed?: number[];
  /** Slots currently inside the graze band; paid only if they exit without a hit. */
  near?: number[];
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  r: number;
  t: number;
  mode: 'sine' | 'path' | 'formation' | 'dive' | 'hover' | 'cross' | 'drift' | 'home' | 'leave';
  /** Cubic path: four x,y control points. */
  path: number[];
  dur: number;
  ax: number;
  ay: number;
  fireCd: number;
  /** Shots this enemy has fired. */
  shots: number;
  timer: number;
  /** Drawing heading in radians, 0 points down the screen. */
  heading: number;
  flash: number;
  seed: number;
  dead: boolean;
  /** Last pilot to damage this enemy, and the world time of that hit (assists). */
  lastHitBy: number;
  lastHitAt: number;
  /** Variant flags set by waves or summoned craft. */
  shield?: number;
  split?: boolean;
  jam?: boolean;
  phoenix?: boolean;
  phoenixUsed?: boolean;
  elite?: boolean;
  golden?: boolean;
  prox?: boolean;
  retreated?: boolean;
  leader?: boolean;
  /** Formation group id, for leader scatter and perfect-wave bonuses. */
  group?: number;
}

export type PartKind = 'gun' | 'engine' | 'bay' | 'pod' | 'core' | 'jet';

export interface BossPart {
  kind: PartKind;
  dx: number;
  dy: number;
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  cd: number;
  alive: boolean;
  flash: number;
  heading: number;
  /** Seconds a jammed carrier bay stays silent after taking a hit. */
  disabledT?: number;
  lastHitBy?: number;
  lastHitAt?: number;
}

export interface Boss {
  kind: BossKind;
  name: string;
  x: number;
  y: number;
  t: number;
  entering: boolean;
  dying: number;
  cd: number;
  cd2: number;
  cd3: number;
  spin: number;
  parts: BossPart[];
  enraged?: boolean;
  variant?: number;
}

export interface Laser {
  x: number;
  y: number;
  angle: number;
  sweep: number;
  width: number;
  warn: number;
  active: number;
}

export interface Pickup {
  kind: PickupKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  /** Epic crates grant their upgrade twice. */
  epic?: boolean;
}

export type SimEvent =
  | { t: 'playerHit' | 'shieldHit' | 'respawn' | 'bomb' | 'missile' | 'graze' | 'revive' | 'bombWarn' | 'flak' | 'nova' | 'shieldFull' | 'intercept'; x: number; y: number; slot: number }
  | { t: 'shot'; x: number; y: number; slot: number; cannon: number; rate: number }
  | { t: 'bossPhase'; x: number; y: number; phase: number }
  | { t: 'playerDown'; x: number; y: number; slot: number }
  | { t: 'pickup'; x: number; y: number; slot: number; kind: PickupKind; epic?: boolean }
  | { t: 'tesla'; x: number; y: number; x2: number; y2: number; slot: number }
  | { t: 'explosion'; x: number; y: number; size: number; combo?: number; score?: number }
  | { t: 'hit'; x: number; y: number; armored: boolean; dmg?: number; boss?: boolean; kind?: Bullet['kind'] }
  | { t: 'perfect'; x: number; y: number; slot: number }
  | { t: 'enemyShot' | 'bombDrop' | 'jetPass' | 'supply' | 'crateDrop' | 'laserCharge' | 'laser' | 'launch' | 'rocket' | 'flakBurst'; x: number; y: number }
  | { t: 'bossWarning' | 'bossDown' | 'cleared' | 'failed' };

export interface Participant {
  slot: number;
  loadout: Loadout;
  score: number;
  callsign?: string;
}

export type Wave =
  | { at: number; type: 'stream'; kind: EnemyKind; count: number; gap: number; from: 'left' | 'right' | 'top' | 'both' }
  | { at: number; type: 'formation'; kind: EnemyKind; cols: number; rows: number; y: number }
  | { at: number; type: 'heavy'; kind: 'bomber' | 'blimp' | 'heli' | 'stealth'; count: number }
  | { at: number; type: 'mines'; count: number }
  | { at: number; type: 'rush'; count: number }
  | { at: number; type: 'missiles'; count: number }
  | { at: number; type: 'supply' }
  | { at: number; type: 'helix'; kind: EnemyKind; count: number }
  | { at: number; type: 'crossfire'; count: number }
  | { at: number; type: 'column'; kind: EnemyKind; count: number }
  | { at: number; type: 'convoy'; count: number }
  | { at: number; type: 'ambush'; count: number }
  | { at: number; type: 'gauntlet'; count: number };

export type Theme = 'coast' | 'canyon' | 'city' | 'arctic' | 'strato';

export interface LevelDef {
  name: string;
  subtitle: string;
  theme: Theme;
  boss: BossKind;
  waves: Wave[];
  /** Optional side goal that pays a crate when met. */
  objective?: { kind: 'bomber' | 'rush' | 'formation' | 'escort'; count: number };
  /** Grade thresholds for the campaign record. */
  parScore?: number;
  parTime?: number;
}
