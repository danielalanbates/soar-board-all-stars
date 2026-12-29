// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import { UPGRADES } from '../core/upgrades.ts';
import { PLAYER_COLORS } from '../core/const.ts';
import type { SimEvent } from '../core/types.ts';
import { canvas, radial, text } from './draw.ts';
import type { Ctx } from './draw.ts';
import { PICKUP_TINT } from './sprites.ts';

interface Particle {
  kind: 'fire' | 'smoke' | 'spark' | 'debris' | 'ring' | 'glow' | 'bolt';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  spin: number;
  color: string;
}

interface Label {
  x: number;
  y: number;
  life: number;
  text: string;
  color: string;
  size?: number;
}

export function glowSprite(inner: string, mid: string, size = 128): HTMLCanvasElement {
  const [c, g] = canvas(size, size);
  const r = size / 2;
  g.fillStyle = radial(g, r, r, 0, r, [[0, inner], [0.35, mid], [1, 'rgba(0,0,0,0)']]);
  g.fillRect(0, 0, size, size);
  return c;
}

const LIMIT = 900;

export class Effects {
  private items: Particle[] = [];
  private labels: Label[] = [];
  shake = 0;
  private fire = glowSprite('rgba(255,250,220,1)', 'rgba(255,150,40,0.85)');
  private smoke = glowSprite('rgba(45,42,40,0.75)', 'rgba(40,38,36,0.45)');
  private spark = glowSprite('rgba(255,255,255,1)', 'rgba(120,200,255,0.7)');

  clear(): void {
    this.items = [];
    this.labels = [];
    this.shake = 0;
  }

  private add(p: Partial<Particle> & { kind: Particle['kind']; x: number; y: number; life: number; size: number }): void {
    if (this.items.length >= LIMIT) this.items.shift();
    this.items.push({ vx: 0, vy: 0, spin: 0, color: '#ffffff', max: p.life, ...p });
  }

  private burst(x: number, y: number, n: number, kind: Particle['kind'], speed: number, life: number, size: number, color = '#ffd27a'): void {
    n = Math.max(1, Math.round(n * this.budgetScale));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random() * 0.75);
      this.add({
        kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.6),
        size: size * (0.6 + Math.random() * 0.7), spin: (Math.random() - 0.5) * 12, color,
      });
    }
  }

  /** Calm FX (settings): smaller blasts, gentler shake. */
  reducedFlash = false;
  /** Adaptive quality particle budget (1 high, 0.4 low). */
  budgetScale = 1;

  explode(x: number, y: number, size: number): void {
    const k = ([0, 0.7, 1, 1.55, 3.2][size] ?? 1) * (this.reducedFlash ? 0.55 : 1);
    const ring = size >= 4 ? '#ffd27a' : size === 3 ? '#ffb13b' : size === 2 ? '#ffe2a8' : '#fff3d6';
    this.add({ kind: 'glow', x, y, life: 0.16, size: 190 * k });
    this.add({ kind: 'ring', x, y, life: 0.35 + 0.1 * k, size: 110 * k, color: ring });
    if (size >= 3) this.add({ kind: 'ring', x, y, life: 0.55 + 0.1 * k, size: 190 * k, color: '#ffffff' });
    this.burst(x, y, Math.round(10 * k), 'fire', 190 * k, 0.45 + 0.15 * k, 56 * k);
    this.burst(x, y, Math.round(7 * k), 'smoke', 90 * k, 0.9 + 0.3 * k, 64 * k);
    this.burst(x, y, Math.round(9 * k), 'spark', 620 * Math.sqrt(k), 0.4, 4, size >= 3 ? '#ffd27a' : '#fff3d6');
    this.burst(x, y, Math.round(5 * k), 'debris', 330 * Math.sqrt(k), 0.9, 7 * Math.sqrt(k), size >= 3 ? '#3a2415' : '#2a2620');
    this.shake = Math.min(18, this.shake + [0, 1.5, 3, 6, 16][size] * (this.reducedFlash ? 0.3 : 1));
  }

  handle(events: SimEvent[], showDamage = false): void {
    for (const e of events) {
      switch (e.t) {
        case 'explosion':
          this.explode(e.x, e.y, e.size);
          if (e.score && e.score >= 100) {
            this.labels.push({ x: e.x, y: e.y - 46, life: 0.9, size: 26, text: `+${e.score}`, color: '#ffd27a' });
          }
          break;
        case 'hit':
          this.burst(e.x, e.y, 3, 'spark', 360, 0.18, 3, e.armored ? '#cfe6ff' : '#ffd27a');
          if (showDamage && e.boss && e.dmg) {
            this.labels.push({ x: e.x, y: e.y - 30, life: 0.55, size: 22, text: `${Math.round(e.dmg)}`, color: '#ffd27a' });
          }
          break;
        case 'bombWarn':
          this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.18, size: 130, color: PLAYER_COLORS[e.slot] });
          break;
        case 'playerHit':
          this.burst(e.x, e.y, 14, 'spark', 520, 0.45, 5, PLAYER_COLORS[e.slot]);
          this.burst(e.x, e.y, 5, 'smoke', 80, 0.7, 50);
          this.shake = Math.min(18, this.shake + 7);
          break;
        case 'shieldHit':
          this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.35, size: 120, color: '#7fd4ff' });
          this.burst(e.x, e.y, 10, 'spark', 420, 0.3, 4, '#7fd4ff');
          break;
        case 'tesla':
          this.add({ kind: 'bolt', x: e.x, y: e.y, x2: e.x2, y2: e.y2, life: 0.16, size: 3, color: '#9fe8ff' });
          this.burst(e.x2, e.y2, 5, 'spark', 300, 0.25, 3, '#9fe8ff');
          break;
        case 'nova':
          this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.42, size: 280, color: '#54e0ff' });
          this.burst(e.x, e.y, 12, 'spark', 460, 0.32, 4, '#aef3ff');
          break;
        case 'flakBurst':
          this.explode(e.x, e.y, 1);
          break;
        case 'shieldFull':
          this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.4, size: 110, color: '#6ecdff' });
          break;
        case 'intercept':
          this.burst(e.x, e.y, 6, 'spark', 300, 0.22, 3, '#ffcf5c');
          break;
        case 'pickup': {
          const color = PICKUP_TINT[e.kind];
          if (e.kind === 'repair') this.burst(e.x, e.y, 8, 'spark', 260, 0.4, 4, '#7dff9a');
          if (e.epic) this.burst(e.x, e.y, 22, 'spark', 420, 0.55, 4, '#ffe2a8');
          this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.3, size: 100, color });
          const TEMP_LABEL: Partial<Record<typeof e.kind, string>> = { ghost: 'GHOST', brake: 'TIME BRAKE', lance: 'LANCE', halo: 'DOUBLE SCORE' };
          const label = e.kind === 'repair' ? 'HULL' : (TEMP_LABEL[e.kind] ?? UPGRADES[e.kind as keyof typeof UPGRADES]?.name.toUpperCase() ?? e.kind.toUpperCase());
          this.labels.push({ x: e.x, y: e.y - 90, life: 1, text: `+ ${label}`, color });
          break;
        }
        case 'respawn':
          this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.55, size: 190, color: PLAYER_COLORS[e.slot] });
          break;
        case 'revive':
          this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.6, size: 220, color: PLAYER_COLORS[e.slot] });
          this.labels.push({ x: e.x, y: e.y - 90, life: 1.1, text: 'REVIVED', color: PLAYER_COLORS[e.slot] });
          break;
        case 'graze':
          this.burst(e.x, e.y, 4, 'spark', 300, 0.22, 3, PLAYER_COLORS[e.slot]);
          break;
        case 'bossPhase':
          this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.7, size: 420, color: '#ffb13b' });
          this.labels.push({
            x: e.x, y: 300, life: 1.6, size: 46,
            text: e.phase === 1 ? 'ARMOUR BREACH' : 'CORE EXPOSED', color: '#ffb13b',
          });
          break;
        case 'bomb':
          this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.8, size: 1600, color: PLAYER_COLORS[e.slot] });
          this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.55, size: 1100, color: '#ffffff' });
          this.shake = 18;
          break;
        default:
          break;
      }
    }
  }

  /** Continuous trail behind engines and damaged hardware. */
  trail(x: number, y: number, kind: 'fire' | 'smoke', vy: number, size: number): void {
    this.add({ kind, x, y, vx: (Math.random() - 0.5) * 40, vy, life: kind === 'fire' ? 0.22 : 0.8, size });
  }

  update(dt: number): void {
    this.shake = Math.max(0, this.shake - dt * 40);
    for (const p of this.items) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const drag = p.kind === 'spark' ? 2.5 : 1.8;
      p.vx *= 1 - Math.min(1, drag * dt);
      p.vy *= 1 - Math.min(1, drag * dt);
      if (p.kind === 'debris') p.vy += 260 * dt;
    }
    this.items = this.items.filter((p) => p.life > 0);
    for (const l of this.labels) {
      l.life -= dt;
      l.y -= 46 * dt;
    }
    this.labels = this.labels.filter((l) => l.life > 0);
  }

  draw(g: Ctx): void {
    for (const p of this.items) {
      const k = p.life / p.max;
      if (p.kind === 'smoke') {
        const s = p.size * (1.6 - k * 0.8);
        g.globalAlpha = Math.min(1, k * 1.2);
        g.drawImage(this.smoke, p.x - s / 2, p.y - s / 2, s, s);
      } else if (p.kind === 'debris') {
        g.globalAlpha = Math.min(1, k * 2);
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.spin * p.life);
        g.fillStyle = p.color;
        g.fillRect(-p.size, -p.size / 2, p.size * 2, p.size);
        g.restore();
      }
    }
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const p of this.items) {
      const k = p.life / p.max;
      if (p.kind === 'fire' || p.kind === 'glow') {
        const s = p.kind === 'fire' ? p.size * (0.45 + k * 0.75) : p.size * (1.4 - k * 0.4);
        g.globalAlpha = Math.min(1, k * 1.4);
        g.drawImage(p.kind === 'fire' ? this.fire : this.spark, p.x - s / 2, p.y - s / 2, s, s);
      } else if (p.kind === 'spark') {
        g.globalAlpha = k;
        g.strokeStyle = p.color;
        g.lineWidth = p.size * 0.8;
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        g.stroke();
      } else if (p.kind === 'bolt' && p.x2 !== undefined && p.y2 !== undefined) {
        g.globalAlpha = k;
        g.lineCap = 'round';
        g.strokeStyle = 'rgba(159,232,255,0.35)';
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x2, p.y2);
        g.stroke();
        g.strokeStyle = p.color;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(p.x, p.y);
        const segs = 5;
        for (let i = 1; i < segs; i++) {
          const f = i / segs;
          const jitter = Math.sin(p.spin * 37 + i * 91 + p.life * 40) * 16 * (1 - Math.abs(f - 0.5) * 2);
          g.lineTo(p.x + (p.x2 - p.x) * f + jitter, p.y + (p.y2 - p.y) * f + jitter * 0.6);
        }
        g.lineTo(p.x2, p.y2);
        g.stroke();
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.4;
        g.stroke();
      } else if (p.kind === 'ring') {
        g.globalAlpha = k;
        g.strokeStyle = p.color;
        g.lineWidth = 2 + 10 * k;
        g.beginPath();
        g.arc(p.x, p.y, Math.max(1, p.size * (1 - k * k)), 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = k * 0.4;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(p.x, p.y, Math.max(1, p.size * (1 - k * k) * 0.72), 0, Math.PI * 2);
        g.stroke();
      }
    }
    g.restore();
    g.globalAlpha = 1;
    for (const l of this.labels) {
      g.globalAlpha = Math.min(1, l.life * 2);
      const size = l.size ?? 28;
      text(g, l.text, l.x + 2, l.y + 2, size, 'rgba(0,0,0,0.7)', 'center', 800, 2);
      text(g, l.text, l.x, l.y, size, l.color, 'center', 800, 2);
    }
    g.globalAlpha = 1;
  }
}
