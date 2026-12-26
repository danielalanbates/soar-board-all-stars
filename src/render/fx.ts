// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import { PLAYER_COLORS } from '../core/const.ts';
import type { SimEvent } from '../core/types.ts';
import { canvas, radial, text } from './draw.ts';
import type { Ctx } from './draw.ts';
import { PICKUP_TINT } from './sprites.ts';

interface Particle {
  kind: 'fire' | 'smoke' | 'spark' | 'debris' | 'ring' | 'glow';
  x: number;
  y: number;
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
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.25 + Math.random() * 0.75);
      this.add({
        kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.6),
        size: size * (0.6 + Math.random() * 0.7), spin: (Math.random() - 0.5) * 12, color,
      });
    }
  }

  explode(x: number, y: number, size: number): void {
    const k = [0, 0.7, 1, 1.55, 3.2][size] ?? 1;
    this.add({ kind: 'glow', x, y, life: 0.16, size: 190 * k });
    this.add({ kind: 'ring', x, y, life: 0.35 + 0.1 * k, size: 110 * k, color: '#ffe2a8' });
    this.burst(x, y, Math.round(10 * k), 'fire', 190 * k, 0.45 + 0.15 * k, 56 * k);
    this.burst(x, y, Math.round(7 * k), 'smoke', 90 * k, 0.9 + 0.3 * k, 64 * k);
    this.burst(x, y, Math.round(9 * k), 'spark', 620 * Math.sqrt(k), 0.4, 4);
    this.burst(x, y, Math.round(5 * k), 'debris', 330 * Math.sqrt(k), 0.9, 7 * Math.sqrt(k), '#2a2620');
    this.shake = Math.min(18, this.shake + [0, 1.5, 3, 6, 16][size]);
  }

  handle(events: SimEvent[]): void {
    for (const e of events) {
      switch (e.t) {
        case 'explosion':
          this.explode(e.x, e.y, e.size);
          break;
        case 'hit':
          this.burst(e.x, e.y, 3, 'spark', 360, 0.18, 3, e.armored ? '#cfe6ff' : '#ffd27a');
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
        case 'pickup': {
          const color = PICKUP_TINT[e.kind];
          this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.3, size: 100, color });
          const label = {
            ammo: 'AMMO', repair: 'HULL', cannon: 'CANNON', rate: 'FIRE RATE', missiles: 'MISSILES', shield: 'SHIELD',
            ammoCap: 'MAGAZINE', magnet: 'MAGNET', drones: 'WINGMAN', bombs: 'BOMB',
          }[e.kind];
          this.labels.push({ x: e.x, y: e.y - 90, life: 1, text: `+ ${label}`, color });
          break;
        }
        case 'respawn':
          this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.55, size: 190, color: PLAYER_COLORS[e.slot] });
          break;
        case 'bomb':
          this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.8, size: 1600, color: PLAYER_COLORS[e.slot] });
          this.add({ kind: 'ring', x: e.x, y: e.y, life: 0.55, size: 1100, color: '#ffffff' });
          this.shake = 18;
          break;
        case 'lowAmmo':
          this.labels.push({ x: e.x, y: e.y - 100, life: 1.2, text: 'LOW AMMO', color: '#ffcc55' });
          break;
        case 'dry':
          this.labels.push({ x: e.x, y: e.y - 100, life: 1.6, text: 'OUT OF AMMO', color: '#ff6b5a' });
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
      } else if (p.kind === 'ring') {
        g.globalAlpha = k;
        g.strokeStyle = p.color;
        g.lineWidth = 2 + 10 * k;
        g.beginPath();
        g.arc(p.x, p.y, Math.max(1, p.size * (1 - k * k)), 0, Math.PI * 2);
        g.stroke();
      }
    }
    g.restore();
    g.globalAlpha = 1;
    for (const l of this.labels) {
      g.globalAlpha = Math.min(1, l.life * 2);
      text(g, l.text, l.x + 2, l.y + 2, 28, 'rgba(0,0,0,0.7)', 'center', 800, 2);
      text(g, l.text, l.x, l.y, 28, l.color, 'center', 800, 2);
    }
    g.globalAlpha = 1;
  }
}
