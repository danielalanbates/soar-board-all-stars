// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Distinct vector art for every projectile in the game, painted once and cached.
// Player rounds: needle, slug, finned rocket, orb, star shell.
// Foe rounds: plasma ball, dart, barrel, arrow rocket, burst.
import { paletteVersion, PLAYER_COLORS } from '../core/const.ts';
import type { Bullet, Hostile } from '../core/types.ts';
import { canvas, chamfer, disc, fillStroke, linear, mirror, oval, poly, radial } from './draw.ts';

export type PlayerRound = Bullet['kind'];
export type FoeRound = Hostile['kind'];

const shotCache = new Map<string, HTMLCanvasElement>();
const foeCache = new Map<string, HTMLCanvasElement>();

function shotKey(slot: number, kind: PlayerRound): string {
  return `${paletteVersion}:${slot}:${kind}`;
}

function ink(color: string): string {
  return color;
}

/** Slender needle: white core, player-color fringe, pointed tip, fading tail. */
function paintNeedle(color: string): HTMLCanvasElement {
  const [c, g] = canvas(48, 112);
  g.translate(24, 56);
  disc(g, 0, -28, 22, radial(g, 0, -28, 0, 22, [[0, color], [1, 'rgba(0,0,0,0)']]));
  g.fillStyle = linear(g, 0, -52, 0, 52, [[0, '#ffffff'], [0.35, '#fff6c8'], [0.6, color], [1, 'rgba(0,0,0,0)']]);
  g.beginPath();
  g.moveTo(0, -52);
  g.quadraticCurveTo(9, -30, 7, 52);
  g.lineTo(-7, 52);
  g.quadraticCurveTo(-9, -30, 0, -52);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(0, -52);
  g.quadraticCurveTo(3.5, -30, 2.5, 30);
  g.lineTo(-2.5, 30);
  g.quadraticCurveTo(-3.5, -30, 0, -52);
  g.fill();
  return c;
}

/** Blunt heavy slug: armored bands, dark rim, hot core. */
function paintSlug(color: string): HTMLCanvasElement {
  const [c, g] = canvas(64, 96);
  g.translate(32, 48);
  disc(g, 0, -10, 26, radial(g, 0, -10, 0, 26, [[0, color], [1, 'rgba(0,0,0,0)']]));
  poly(g, [-13, -34, 13, -34, 15, 30, -15, 30]);
  fillStroke(g, linear(g, -15, 0, 15, 0, [[0, '#ffffff'], [0.4, color], [1, '#1a2230']]), 'rgba(8,12,20,0.85)', 2.5);
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.ellipse(0, -22, 7, 14, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(10,16,28,0.85)';
  for (const y of [-6, 8]) g.fillRect(-15, y, 30, 5);
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillRect(-15, -2, 30, 2);
  return c;
}

/** Finned player rocket: nose cone, window dot, twin fins. */
function paintRocket(color: string): HTMLCanvasElement {
  const [c, g] = canvas(72, 120);
  g.translate(36, 60);
  disc(g, 0, 10, 26, radial(g, 0, 10, 0, 26, [[0, 'rgba(255,150,60,0.8)'], [1, 'rgba(0,0,0,0)']]));
  mirror(g, [0, -52, 11, -38, 11, 28, 0, 44]);
  fillStroke(g, linear(g, -11, 0, 11, 0, [[0, '#ffffff'], [0.5, color], [1, '#232c3d']]), 'rgba(8,12,20,0.85)', 2);
  poly(g, [0, -52, 11, -38, -11, -38]);
  fillStroke(g, '#f4f1e6', 'rgba(8,12,20,0.8)', 1.5);
  for (const s of [-1, 1]) {
    poly(g, [s * 11, 8, s * 22, 34, s * 11, 30]);
    fillStroke(g, color, 'rgba(8,12,20,0.8)', 1.5);
  }
  disc(g, 0, -22, 4, '#10141c');
  disc(g, 0, -22, 2, '#bfe9ff');
  g.fillStyle = '#2a2f38';
  g.fillRect(-11, 30, 22, 7);
  disc(g, 0, 40, 5, '#ffb13b');
  return c;
}

/** Drone orb: dark rim, player shell, hot core, orbit ring. */
function paintOrb(color: string): HTMLCanvasElement {
  const [c, g] = canvas(72, 72);
  g.translate(36, 36);
  disc(g, 0, 0, 30, 'rgba(10,8,18,0.9)');
  disc(g, 0, 0, 24, radial(g, -6, -8, 0, 26, [[0, '#ffffff'], [0.45, color], [1, '#101a30']]));
  disc(g, 0, 0, 9, '#ffffff');
  g.strokeStyle = color;
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(0, 0, 29, 0, Math.PI * 2);
  g.stroke();
  return c;
}

/** Flak star shell: eight spikes, amber shell, white core. */
function paintStar(): HTMLCanvasElement {
  const [c, g] = canvas(84, 84);
  g.translate(42, 42);
  disc(g, 0, 0, 30, radial(g, 0, 0, 0, 30, [[0, 'rgba(255,190,80,0.9)'], [1, 'rgba(0,0,0,0)']]));
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const ax = Math.cos(a);
    const ay = Math.sin(a);
    const bx = Math.cos(a + Math.PI / 8);
    const by = Math.sin(a + Math.PI / 8);
    g.moveTo(ax * 30, ay * 30);
    g.lineTo(bx * 12, by * 12);
  }
  g.closePath();
  fillStroke(g, '#ffb13b', 'rgba(20,10,4,0.85)', 2);
  disc(g, 0, 0, 10, '#fff7e8');
  disc(g, 0, 0, 5, '#ff7a2c');
  return c;
}

export function playerRound(slot: number, kind: PlayerRound): HTMLCanvasElement {
  const key = shotKey(slot, kind);
  const hit = shotCache.get(key);
  if (hit) return hit;
  const color = ink(PLAYER_COLORS[slot] ?? '#ffffff');
  const img = kind === 'heavy' ? paintSlug(color) : kind === 'missile' ? paintRocket(color) : kind === 'drone' ? paintOrb(color) : kind === 'flak' ? paintStar() : paintNeedle(color);
  if (shotCache.size > 40) shotCache.clear();
  shotCache.set(key, img);
  return img;
}

/** Base size multiplier per player round kind, before power and settings. */
export function roundSize(kind: PlayerRound): number {
  if (kind === 'drone') return 0.72;
  if (kind === 'heavy') return 1.3;
  if (kind === 'flak') return 1.7;
  if (kind === 'missile') return 1.05;
  return 1;
}

/** Plasma ball: magenta core, white heart, soft halo baked in. */
function paintFoeOrb(): HTMLCanvasElement {
  const [c, g] = canvas(72, 72);
  g.translate(36, 36);
  disc(g, 0, 0, 34, radial(g, 0, 0, 0, 34, [[0, 'rgba(255,47,125,0.9)'], [0.55, 'rgba(255,47,125,0.45)'], [1, 'rgba(0,0,0,0)']]));
  disc(g, 0, 0, 15, '#2a0a1e');
  disc(g, 0, 0, 13, '#ff2f7d');
  disc(g, -3, -4, 6, '#fff0f6');
  return c;
}

/** Slim dart: orange shaft, white spine, dark rim. */
function paintDart(): HTMLCanvasElement {
  const [c, g] = canvas(92, 40);
  g.translate(46, 20);
  oval(g, 0, 0, 44, 18, 'rgba(20,0,16,0.85)');
  oval(g, 2, 0, 36, 13, '#ff8a14');
  oval(g, 4, 0, 22, 6, '#fff7e8');
  poly(g, [44, 0, 30, -8, 30, 8]);
  fillStroke(g, '#fff7e8', 'rgba(20,0,16,0.85)', 1.5);
  return c;
}

/** Dropped barrel: dark body, amber bands, hazard base. */
function paintBarrel(): HTMLCanvasElement {
  const [c, g] = canvas(64, 88);
  g.translate(32, 44);
  oval(g, 0, 0, 15, 24, '#15181d');
  g.strokeStyle = '#ffc233';
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = '#ffc233';
  g.fillRect(-15, -6, 30, 5);
  g.fillRect(-15, 8, 30, 5);
  g.fillStyle = '#5a626d';
  g.fillRect(-13, -32, 26, 9);
  chamfer(g, -13, -32, 26, 9, 2);
  fillStroke(g, '#5a626d', 'rgba(8,12,20,0.85)', 1.5);
  return c;
}

/** Arrow rocket: red body, pale nose, twin fins, hot tail dot. */
function paintArrow(): HTMLCanvasElement {
  const [c, g] = canvas(112, 48);
  g.translate(56, 24);
  oval(g, 0, 0, 52, 20, 'rgba(24,4,4,0.9)');
  oval(g, 4, 0, 42, 14, '#ff3b30');
  oval(g, 26, 0, 12, 8, '#ffd9d2');
  for (const s of [-1, 1]) {
    poly(g, [-28, s * 10, -42, s * 22, -34, s * 8]);
    fillStroke(g, '#8a1f18', 'rgba(10,4,4,0.9)', 1.5);
  }
  disc(g, -48, 0, 6, '#ffb13b');
  disc(g, -48, 0, 3, '#ffffff');
  return c;
}

/** Burst flak: jagged amber disc, dark pits, white heart. */
function paintBurst(): HTMLCanvasElement {
  const [c, g] = canvas(84, 84);
  g.translate(42, 42);
  g.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = i % 2 === 0 ? 32 : 20;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  fillStroke(g, '#ff7a2c', 'rgba(24,8,2,0.9)', 2.5);
  disc(g, 0, 0, 12, '#2a1206');
  disc(g, 0, 0, 7, '#fff1d6');
  return c;
}

export function foeRound(kind: FoeRound): HTMLCanvasElement {
  const hit = foeCache.get(kind);
  if (hit) return hit;
  const img = kind === 'tracer' ? paintDart() : kind === 'bomb' ? paintBarrel() : kind === 'rocket' ? paintArrow() : kind === 'flak' ? paintBurst() : paintFoeOrb();
  foeCache.set(kind, img);
  return img;
}
