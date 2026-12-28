// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.

export type UpgradeKey =
  | 'cannon' | 'rate' | 'power' | 'missiles' | 'shield' | 'armor' | 'magnet' | 'drones' | 'bombs'
  | 'pierce' | 'splash' | 'thrusters' | 'reach' | 'regen' | 'nova' | 'beam' | 'tailgun' | 'sidepods'
  | 'lucky' | 'greed' | 'scope' | 'flare' | 'bounty' | 'veteran';

export type Loadout = Record<UpgradeKey, number>;

export type PickupKind = 'repair' | UpgradeKey;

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
  /** Physical Pieces support the lift-and-set-back bomb gesture. */
  piece?: boolean;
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
}

export interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  owner: number;
  kind: 'shot' | 'heavy' | 'missile' | 'drone';
  life: number;
  /** Enemy ids this round has already pierced through. */
  pierce?: number;
  struck?: number[];
  /** Splash rank of the firing ship, carried with the round. */
  splash?: number;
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
}

export type SimEvent =
  | { t: 'shot' | 'playerHit' | 'shieldHit' | 'respawn' | 'bomb' | 'missile'; x: number; y: number; slot: number }
  | { t: 'playerDown'; x: number; y: number; slot: number }
  | { t: 'pickup'; x: number; y: number; slot: number; kind: PickupKind }
  | { t: 'explosion'; x: number; y: number; size: number }
  | { t: 'hit'; x: number; y: number; armored: boolean }
  | { t: 'enemyShot' | 'bombDrop' | 'jetPass' | 'supply' | 'crateDrop' | 'laserCharge' | 'laser' | 'launch' | 'rocket'; x: number; y: number }
  | { t: 'bossWarning' | 'bossDown' | 'cleared' | 'failed' };

export interface Participant {
  slot: number;
  loadout: Loadout;
  score: number;
}

export type Wave =
  | { at: number; type: 'stream'; kind: EnemyKind; count: number; gap: number; from: 'left' | 'right' | 'top' | 'both' }
  | { at: number; type: 'formation'; kind: EnemyKind; cols: number; rows: number; y: number }
  | { at: number; type: 'heavy'; kind: 'bomber' | 'blimp' | 'heli' | 'stealth'; count: number }
  | { at: number; type: 'mines'; count: number }
  | { at: number; type: 'rush'; count: number }
  | { at: number; type: 'missiles'; count: number }
  | { at: number; type: 'supply' };

export type Theme = 'coast' | 'canyon' | 'city' | 'arctic' | 'strato';

export interface LevelDef {
  name: string;
  subtitle: string;
  theme: Theme;
  boss: BossKind;
  waves: Wave[];
}
