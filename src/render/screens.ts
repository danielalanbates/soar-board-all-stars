// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Menus and the screens between missions.
import { H, PLAYER_COLORS, PLAYER_NAMES, W } from '../core/const.ts';
import { LEVELS } from '../core/levels.ts';
import { UPGRADES } from '../core/upgrades.ts';
import type { View, Widget } from '../app/view.ts';
import { chamfer, disc, fillStroke, linear, poly, text } from './draw.ts';
import type { Ctx } from './draw.ts';
import { paintBadge } from './sprites.ts';
import type { Art, Sprite } from './sprites.ts';

const LETTERS: number[][][] = [
  // S
  [[22, 0, 100, 0, 92, 28, 34, 28, 28, 34, 28, 52, 34, 58, 78, 58, 100, 80, 100, 118, 78, 140, 0, 140, 8, 112, 66, 112, 72, 106, 72, 92, 66, 86, 22, 86, 0, 64, 0, 22]],
  // O
  [[22, 0, 78, 0, 100, 22, 100, 118, 78, 140, 22, 140, 0, 118, 0, 22], [34, 28, 28, 34, 28, 106, 34, 112, 66, 112, 72, 106, 72, 34, 66, 28]],
  // A, shaped like the arrow itself
  [[50, -16, 106, 140, 75, 140, 65, 110, 35, 110, 25, 140, -6, 140], [50, 48, 59, 84, 41, 84]],
  // R
  [[0, 0, 78, 0, 100, 22, 100, 64, 80, 84, 104, 140, 72, 140, 53, 88, 28, 88, 28, 140, 0, 140], [28, 28, 28, 60, 66, 60, 72, 54, 72, 34, 66, 28]],
];

function logo(g: Ctx, cx: number, top: number, scale: number): void {
  const gap = 34;
  const width = 4 * 100 + 3 * gap;
  g.save();
  g.translate(cx - (width / 2) * scale, top);
  g.scale(scale, scale);
  g.transform(1, 0, -0.14, 1, 14, 0);
  LETTERS.forEach((paths, i) => {
    const trace = (dx: number, dy: number) => {
      g.beginPath();
      for (const p of paths) {
        g.moveTo(p[0] + dx + i * (100 + gap), p[1] + dy);
        for (let k = 2; k < p.length; k += 2) g.lineTo(p[k] + dx + i * (100 + gap), p[k + 1] + dy);
        g.closePath();
      }
    };
    trace(8, 10);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fill('evenodd');
    trace(0, 0);
    g.fillStyle = linear(g, 0, 0, 0, 140, [[0, '#ffffff'], [0.45, '#ffe08a'], [0.52, '#ff9d2e'], [1, '#d8362c']]);
    g.fill('evenodd');
    g.strokeStyle = '#1a0d14';
    g.lineWidth = 4;
    g.stroke();
  });
  g.restore();
  const y = top + 176 * scale;
  g.fillStyle = 'rgba(6,12,28,0.75)';
  chamfer(g, cx - 330, y - 30, 660, 60, 18);
  g.fill();
  text(g, 'BOARD ALL STARS', cx, y + 2, 46, '#e8f4ff', 'center', 900, 14);
}

function drawSprite(g: Ctx, s: Sprite, x: number, y: number, angle = 0, scale = 1): void {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.drawImage(s.img, (-s.w / 2) * scale, (-s.h / 2) * scale, s.w * scale, s.h * scale);
  g.restore();
}

export function widget(g: Ctx, w: Widget, focused: number[]): void {
  g.save();
  if (w.dimmed) g.globalAlpha = 0.35;
  if (w.style === 'pad') {
    const cx = w.x + w.w / 2;
    const cy = w.y + w.h / 2;
    const color = PLAYER_COLORS[w.owner ?? 0];
    disc(g, cx, cy, w.w / 2, 'rgba(6,12,26,0.62)');
    g.strokeStyle = color;
    g.lineWidth = w.selected ? 10 : 4;
    g.stroke();
    g.setLineDash([18, 14]);
    g.beginPath();
    g.arc(cx, cy, w.w / 2 - 24, 0, Math.PI * 2);
    g.lineWidth = 3;
    g.stroke();
    g.setLineDash([]);
    if (!w.selected) text(g, w.label, cx, cy, 120, color, 'center', 900);
    text(g, w.sub ?? '', cx, w.y + w.h + 34, 30, w.selected ? color : '#c6d6f0', 'center', 800, 2);
  } else if (w.style === 'card') {
    const color = PLAYER_COLORS[w.owner ?? 0];
    chamfer(g, w.x, w.y, w.w, w.h, 22);
    fillStroke(g, w.selected ? 'rgba(40,60,100,0.95)' : 'rgba(9,16,34,0.9)', w.selected ? '#ffffff' : color, w.selected ? 5 : 2.5);
    if (w.upgrade) {
      paintBadge(g, w.upgrade, w.x + 56, w.y + w.h / 2, 1.25);
      text(g, w.label.toUpperCase(), w.x + 108, w.y + 40, 30, '#ffffff', 'left', 900, 1);
      text(g, w.sub ?? '', w.x + 108, w.y + 76, 21, '#a9c0e4', 'left', 600);
      const max = UPGRADES[w.upgrade].max;
      for (let i = 0; i < max; i++) {
        g.fillStyle = i < (w.level ?? 0) ? color : i === (w.level ?? 0) ? '#ffffff' : 'rgba(255,255,255,0.16)';
        g.fillRect(w.x + 108 + i * 30, w.y + w.h - 34, 24, 10);
      }
    }
  } else if (w.style !== 'ghost') {
    const primary = w.style === 'primary';
    chamfer(g, w.x, w.y, w.w, w.h, Math.min(24, w.h / 3));
    fillStroke(
      g,
      primary ? linear(g, 0, w.y, 0, w.y + w.h, [[0, '#ffb13b'], [1, '#d8481f']]) : 'rgba(9,18,38,0.88)',
      primary ? '#fff0c8' : '#6f94c9', 2.5,
    );
    const size = w.style === 'small' ? 28 : 40;
    text(g, w.label.toUpperCase(), w.x + w.w / 2, w.y + w.h / 2 - (w.sub ? 11 : -2), size, '#ffffff', 'center', 900, 3);
    if (w.sub) text(g, w.sub, w.x + w.w / 2, w.y + w.h / 2 + 24, 21, primary ? '#ffeecb' : '#9fb6dc', 'center', 600);
  }
  focused.forEach((slot, i) => {
    g.globalAlpha = 1;
    const m = 10 + i * 7;
    g.strokeStyle = PLAYER_COLORS[slot];
    g.lineWidth = 4;
    if (w.style === 'pad') {
      g.beginPath();
      g.arc(w.x + w.w / 2, w.y + w.h / 2, w.w / 2 + m, 0, Math.PI * 2);
    } else chamfer(g, w.x - m, w.y - m, w.w + m * 2, w.h + m * 2, 26);
    g.stroke();
  });
  g.restore();
}

function shade(g: Ctx, alpha: number): void {
  g.fillStyle = `rgba(4,8,20,${alpha})`;
  g.fillRect(0, 0, W, H);
}

function header(g: Ctx, title: string, sub: string): void {
  text(g, title, W / 2, 110, 84, '#ffffff', 'center', 900, 8);
  g.fillStyle = '#ffb13b';
  poly(g, [W / 2 - 190, 164, W / 2 + 190, 164, W / 2 + 176, 172, W / 2 - 176, 172]);
  g.fill();
  if (sub) text(g, sub, W / 2, 208, 32, '#bcd0f0', 'center', 600, 1);
}

function footer(g: Ctx): void {
  text(g, 'Copyright 2026 Daniel Bates / Bates LLC. All rights reserved.', W / 2, H - 26, 20, 'rgba(210,225,250,0.7)', 'center', 600, 1);
}

export function drawScreen(g: Ctx, v: View, art: Art): void {
  const t = v.time;
  switch (v.screen) {
    case 'title': {
      shade(g, 0.3);
      logo(g, W / 2, 130, 1.35);
      for (let i = 0; i < 4; i++) {
        drawSprite(g, art.ship(i, v.campaign.arrows[i].loadout), W / 2 + (i - 1.5) * 220, 520 + Math.sin(t * 2 + i) * 12, 0, 1.05);
      }
      if (v.notice) text(g, v.notice, W / 2, 990, 28, '#ffc86a', 'center', 700, 3);
      footer(g);
      break;
    }
    case 'settings':
      shade(g, 0.6);
      header(g, 'SETTINGS', '');
      text(g, `VOLUME  ${Math.round(v.campaign.settings.volume * 100)}`, W / 2, 400, 44, '#ffffff', 'center', 800, 4);
      g.fillStyle = 'rgba(255,255,255,0.15)';
      g.fillRect(W / 2 - 250, 440, 500, 14);
      g.fillStyle = '#ffb13b';
      g.fillRect(W / 2 - 250, 440, 500 * v.campaign.settings.volume, 14);
      break;
    case 'lobby': {
      shade(g, 0.42);
      const level = LEVELS[v.campaign.level];
      header(g, 'CHOOSE YOUR ARROW', `Mission ${v.campaign.level + 1} of ${LEVELS.length}: ${level.name}`);
      text(
        g,
        v.onBoard ? 'Set your arrow on a numbered pad. Turn it to aim.'
          : 'Tap or click a pad.  Keyboard: Space (WASD) or Enter (arrow keys).  Gamepad: A.',
        W / 2, 262, 28, '#ffffff', 'center', 600,
      );
      if (!v.onBoard) text(g, 'Mouse: move to fly, scroll to aim, right-click to drop a bomb. Guns fire on their own.', W / 2, 312, 28, '#ffffff', 'center', 600);
      break;
    }
    case 'intro': {
      shade(g, 0.35);
      const level = LEVELS[v.world?.levelIndex ?? 0];
      const slide = Math.max(0, 1 - v.screenTime * 2.5);
      text(g, `MISSION ${(v.world?.levelIndex ?? 0) + 1}`, W / 2 - slide * 900, 420, 44, '#ffc86a', 'center', 900, 16);
      text(g, level.name.toUpperCase(), W / 2 + slide * 900, 510, 110, '#ffffff', 'center', 900, 10);
      text(g, level.subtitle, W / 2, 600, 36, '#c9daf5', 'center', 600);
      text(g, 'Fly over crates to upgrade your ship. Lift and reset your arrow, or tap your bomb, to clear the sky.', W / 2, 690, 27, '#ffffff', 'center', 600);
      break;
    }
    case 'paused':
      shade(g, 0.66);
      header(g, 'PAUSED', '');
      break;
    case 'failed':
      shade(g, 0.72);
      header(g, 'SQUADRON DOWN', 'Your upgrades stay with your arrows. Go again.');
      break;
    case 'hangar': {
      shade(g, 0.74);
      const done = v.world?.levelIndex ?? 0;
      header(g, 'MISSION COMPLETE', `${LEVELS[done].name} is clear. Each pilot picks one upgrade.`);
      const ships = v.world?.ships ?? [];
      ships.forEach((s, i) => {
        const cx = (W / ships.length) * (i + 0.5);
        drawSprite(g, art.ship(s.slot, v.campaign.arrows[s.slot].loadout), cx - 150, 290, 0, 0.66);
        text(g, `${PLAYER_NAMES[s.slot].toUpperCase()} ${s.slot + 1}`, cx - 90, 278, 34, PLAYER_COLORS[s.slot], 'left', 900, 3);
        text(g, `${s.score.toLocaleString('en-US')} pts   ${s.kills} down`, cx - 90, 312, 24, '#cddcf4', 'left', 600);
        if (!v.widgets.some((w) => w.style === 'card' && w.owner === s.slot)) {
          text(g, 'FULLY UPGRADED', cx, 615, 40, PLAYER_COLORS[s.slot], 'center', 900, 4);
        }
      });
      break;
    }
    case 'victory': {
      shade(g, 0.55);
      logo(g, W / 2, 90, 0.85);
      text(g, 'THE SKY IS YOURS', W / 2, 390, 68, '#ffffff', 'center', 900, 10);
      const ships = [...(v.world?.ships ?? [])].sort((a, b) => b.score - a.score);
      ships.forEach((s, i) => {
        const y = 480 + i * 80;
        chamfer(g, W / 2 - 430, y - 32, 860, 64, 16);
        fillStroke(g, 'rgba(9,16,34,0.9)', PLAYER_COLORS[s.slot], 3);
        text(g, `${i + 1}`, W / 2 - 390, y + 2, 40, '#ffffff', 'center', 900);
        drawSprite(g, art.ship(s.slot, s.loadout), W / 2 - 320, y, 0, 0.36);
        text(g, `${PLAYER_NAMES[s.slot].toUpperCase()} ${s.slot + 1}`, W / 2 - 270, y + 2, 34, PLAYER_COLORS[s.slot], 'left', 900, 2);
        text(g, `${s.score.toLocaleString('en-US')} pts`, W / 2 + 390, y + 2, 34, '#ffffff', 'right', 800);
      });
      footer(g);
      break;
    }
    default:
      break;
  }

  for (const w of v.widgets) widget(g, w, v.focus.filter((f) => f.id === w.id).map((f) => f.slot));

  if (v.screen === 'lobby') {
    for (const seat of v.seats) {
      const pad = v.widgets.find((w) => w.id === `pad:${seat.slot}`);
      if (!pad) continue;
      drawSprite(g, art.ship(seat.slot, v.campaign.arrows[seat.slot].loadout), pad.x + pad.w / 2, pad.y + pad.h / 2 + Math.sin(t * 3 + seat.slot) * 8, seat.aim, 1.35);
    }
  }
}
