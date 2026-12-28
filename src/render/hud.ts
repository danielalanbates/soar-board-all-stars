// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import { PARK_AFTER, PLAYER_COLORS, PLAYER_NAMES, W } from '../core/const.ts';
import type { Ship, UpgradeKey } from '../core/types.ts';
import { maxHull, UPGRADE_KEYS, UPGRADES } from '../core/upgrades.ts';
import type { World } from '../core/world.ts';
import { bombRect, hudRect, PAUSE_RECT } from '../app/view.ts';
import { chamfer, disc, fillStroke, outlined, poly, text } from './draw.ts';
import type { Ctx } from './draw.ts';
import { paintBadge, PICKUP_TINT } from './sprites.ts';

/** Status ring drawn around a ship, wide enough to show past a physical Piece. */
export function shipRing(g: Ctx, s: Ship, piece: boolean, time: number): void {
  const color = PLAYER_COLORS[s.slot];
  const r = piece ? 92 : 68;
  g.save();
  g.translate(s.x, s.y);
  g.lineCap = 'round';
  if (piece) {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.strokeStyle = color;
    g.globalAlpha = 0.3;
    g.lineWidth = 3;
    g.stroke();
    g.globalAlpha = 1;
  }
  const hull = maxHull(s.loadout);
  for (let i = 0; i < hull; i++) {
    const x = (i - (hull - 1) / 2) * 20;
    poly(g, [x - 7, r + 16, x, r + 8, x + 7, r + 16, x, r + 24]);
    fillStroke(g, i < s.hull ? '#7dff9a' : 'rgba(20,30,40,0.6)', 'rgba(0,0,0,0.7)', 1.5);
  }
  if (s.shield > 0) {
    g.strokeStyle = `rgba(110,205,255,${0.55 + Math.sin(time * 6) * 0.15})`;
    g.lineWidth = 2 + Math.min(s.shield, 6) * 1.6;
    g.beginPath();
    g.arc(0, 0, r - 14, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}

const BADGES: UpgradeKey[] = ['cannon', 'rate', 'power', 'missiles', 'shield', 'armor', 'magnet', 'drones'];

function panel(g: Ctx, world: World, s: Ship, time: number): void {
  const r = hudRect(s.slot);
  const color = PLAYER_COLORS[s.slot];
  // A panel turns faint while any ship is flying underneath it.
  const covered = world.ships.some((o) => o.alive && o.y > r.y - 60 && o.x > r.x - 40 && o.x < r.x + r.w + 40);
  g.save();
  g.globalAlpha = covered ? 0.24 : 0.88;
  chamfer(g, r.x, r.y, r.w, r.h, 16);
  fillStroke(g, 'rgba(8,14,28,0.82)', color, 2.5);
  g.fillStyle = color;
  g.fillRect(r.x + 8, r.y + 20, 6, r.h - 28);
  text(g, `${PLAYER_NAMES[s.slot].toUpperCase()} ${s.slot + 1}`, r.x + 24, r.y + 18, 24, color, 'left', 900, 2);
  text(g, s.score.toLocaleString('en-US'), r.x + r.w - 96, r.y + 18, 26, '#ffffff', 'right', 800, 1);

  // The eight headline upgrades get badges with their rank; every other kind is a tinted
  // tick below, brighter the higher its rank. The ship itself shows all of them in full.
  const l = s.loadout;
  const slotW = (r.w - 120) / BADGES.length;
  BADGES.forEach((key, i) => {
    const x = r.x + 24 + slotW * (i + 0.5);
    const { min } = UPGRADES[key];
    g.save();
    if (l[key] <= min) g.globalAlpha *= 0.28;
    paintBadge(g, key, x, r.y + 46, 0.5);
    g.restore();
    text(g, `${l[key]}`, x, r.y + 66, 16, l[key] > min ? '#ffffff' : 'rgba(255,255,255,0.35)', 'center', 800);
  });
  const rest = UPGRADE_KEYS.filter((k) => !(BADGES as string[]).includes(k) && k !== 'bombs');
  rest.forEach((key, i) => {
    const { min, max } = UPGRADES[key];
    const f = (l[key] - min) / Math.max(1, max - min);
    const x = r.x + 24 + ((r.w - 120) / rest.length) * (i + 0.5);
    g.globalAlpha = 0.22 + 0.78 * f;
    g.fillStyle = PICKUP_TINT[key];
    g.fillRect(x - 7, r.y + 74, 14, 5);
    g.globalAlpha = 1;
  });

  const b = bombRect(s.slot);
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  disc(g, cx, cy, 34, l.bombs > 0 ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)');
  g.strokeStyle = l.bombs > 0 ? color : '#4a566e';
  g.lineWidth = 3;
  g.stroke();
  paintBadge(g, 'bombs', cx, cy - 5, 0.62);
  text(g, String(l.bombs), cx, cy + 24, 20, '#ffffff', 'center', 900);

  g.globalAlpha = 1;
  const down = !s.alive;
  const lifted = s.alive && s.absent >= PARK_AFTER;
  if (down || lifted) {
    chamfer(g, r.x, r.y - 40, r.w, 32, 8);
    fillStroke(g, 'rgba(8,14,28,0.88)', color, 1.5);
    const msg = lifted ? 'PUT YOUR ARROW BACK ON THE BOARD'
      : s.respawn > 0 ? `BACK IN ${Math.ceil(s.respawn)}`
        : world.reserves > 0 ? 'SHOT DOWN' : 'NO RESERVES LEFT';
    text(g, msg, r.x + r.w / 2, r.y - 23, 20, lifted && Math.sin(time * 6) < 0 ? color : '#ffffff', 'center', 800, 1);
  }
  g.restore();
}

export function drawHud(g: Ctx, world: World, time: number): void {
  for (const s of world.ships) panel(g, world, s, time);

  outlined(g, `MISSION ${world.levelIndex + 1}  ${world.level.name.toUpperCase()}`, 30, 34, 28, '#ffffff', 'left', 800, 3);
  outlined(g, `SQUAD RESERVE ${world.reserves}`, 30, 68, 22, world.reserves <= 1 ? '#ff8a75' : '#c3d8f6', 'left', 700, 2);

  const boss = world.boss;
  if (boss && !boss.dying) {
    const w = 900;
    const x = (W - w) / 2;
    outlined(g, boss.name, W / 2, 28, 30, '#ffdfdb', 'center', 900, 8);
    chamfer(g, x, 48, w, 20, 8);
    fillStroke(g, 'rgba(10,6,12,0.7)', '#ff9a8a', 2);
    const fill = (w - 8) * world.bossFraction;
    g.fillStyle = '#e8433a';
    g.fillRect(x + 4, 52, fill, 12);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(x + 4, 52, fill, 4);
  }

  const p = PAUSE_RECT;
  disc(g, p.x + p.w / 2, p.y + p.h / 2, 32, 'rgba(8,14,28,0.6)');
  g.fillStyle = '#ffffff';
  g.fillRect(p.x + 27, p.y + 24, 8, 28);
  g.fillRect(p.x + 41, p.y + 24, 8, 28);

  if (world.bossWarning > 0 && world.status === 'playing') {
    const on = Math.sin(time * 9) > 0;
    g.fillStyle = `rgba(160,10,10,${on ? 0.4 : 0.22})`;
    g.fillRect(0, 430, W, 180);
    for (let x = -80; x < W + 80; x += 80) {
      const o = (time * 140) % 80;
      poly(g, [x + o, 430, x + o + 40, 430, x + o + 12, 458, x + o - 28, 458]);
      g.fillStyle = '#ffc233';
      g.fill();
      poly(g, [x - o, 582, x - o + 40, 582, x - o + 12, 610, x - o - 28, 610]);
      g.fill();
    }
    text(g, 'WARNING  LARGE CONTACT AHEAD', W / 2, 520, 72, '#ffffff', 'center', 900, 10);
  }
}
