// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import { H, PARK_AFTER, PLAYER_COLORS, W } from '../core/const.ts';
import { coreArmored } from '../core/bosses.ts';
import { LEVELS } from '../core/levels.ts';
import type { Boss, BossPart, Enemy, Hostile, Ship, SimEvent, Theme } from '../core/types.ts';
import type { World } from '../core/world.ts';
import type { View } from '../app/view.ts';
import { Background } from './background.ts';
import { canvas, chamfer, disc, fillStroke, linear, radial, text } from './draw.ts';
import type { Ctx } from './draw.ts';
import { Effects, glowSprite } from './fx.ts';
import { drawHud, shipRing } from './hud.ts';
import { drawScreen } from './screens.ts';
import { droneOffsets } from '../core/upgrades.ts';
import { Art, engines } from './sprites.ts';
import type { Sprite } from './sprites.ts';

const ALTITUDE_X = 44;
const ALTITUDE_Y = 66;
/** A Piece sits on top of its ship, so that ship is drawn larger to show its upgrades around it. */
const PIECE_SCALE = 1.4;

export class Renderer {
  readonly fx = new Effects();
  private g: Ctx;
  private art = new Art();
  private bg: Background | null = null;
  private orb = glowSprite('rgba(255,255,255,1)', 'rgba(255,50,110,0.95)', 64);
  private orbShot = this.hostileSprite(30, 30, '#ff2f7d');
  private tracerShot = this.hostileSprite(46, 20, '#ff8a14');
  private rocketShot = this.hostileSprite(56, 24, '#ff3b30');
  private ember = glowSprite('rgba(255,255,240,1)', 'rgba(255,150,20,0.95)', 64);
  private flame = glowSprite('rgba(255,255,255,1)', 'rgba(80,170,255,0.85)', 64);
  private shots = [0, 1, 2, 3].map((slot) => this.shotSprite(PLAYER_COLORS[slot]));

  constructor(private el: HTMLCanvasElement) {
    const g = el.getContext('2d', { alpha: false });
    if (!g) throw new Error('Canvas 2D is not available');
    this.g = g;
    this.resize();
  }

  resize(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    this.el.style.width = `${W * scale}px`;
    this.el.style.height = `${H * scale}px`;
    this.el.width = Math.max(1, Math.round(W * scale * dpr));
    this.el.height = Math.max(1, Math.round(H * scale * dpr));
  }

  /** Converts a CSS pixel position in the window to game coordinates. */
  toGame(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.el.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * W, y: ((clientY - r.top) / r.height) * H };
  }

  private shotSprite(color: string): HTMLCanvasElement {
    const [c, g] = canvas(24, 56);
    disc(g, 12, 16, 12, radial(g, 12, 16, 0, 12, [[0, color], [1, 'rgba(0,0,0,0)']]));
    g.fillStyle = linear(g, 0, 4, 0, 52, [[0, '#ffffff'], [0.3, '#fff6c8'], [0.55, color], [1, 'rgba(0,0,0,0)']]);
    g.beginPath();
    g.moveTo(12, 2);
    g.quadraticCurveTo(19, 14, 14, 52);
    g.lineTo(10, 52);
    g.quadraticCurveTo(5, 14, 12, 2);
    g.fill();
    return c;
  }

  /** Enemy fire keeps a dark rim so it stands out on any terrain. */
  private hostileSprite(w: number, h: number, color: string): HTMLCanvasElement {
    const [c, g] = canvas(w * 2, h * 2);
    g.scale(2, 2);
    const oval = (rx: number, ry: number, fill: string) => {
      g.beginPath();
      g.ellipse(w / 2, h / 2, rx, ry, 0, 0, Math.PI * 2);
      g.fillStyle = fill;
      g.fill();
    };
    oval(w / 2, h / 2, 'rgba(20,0,16,0.85)');
    oval(w / 2 - 3, h / 2 - 3, color);
    oval(w / 4, h / 4, '#fff7e8');
    return c;
  }

  private background(theme: Theme): Background {
    if (!this.bg || this.bg.theme !== theme) this.bg = new Background(theme);
    return this.bg;
  }

  handle(events: SimEvent[]): void {
    this.fx.handle(events);
  }

  draw(v: View, dt: number): void {
    const g = this.g;
    this.fx.update(v.screen === 'paused' ? 0 : dt);
    g.setTransform(this.el.width / W, 0, 0, this.el.height / H, 0, 0);
    g.imageSmoothingQuality = 'high';

    const world = v.world;
    const inMission = !!world && (v.screen === 'play' || v.screen === 'paused' || v.screen === 'failed' || v.screen === 'intro');
    const theme = world ? world.level.theme : LEVELS[v.campaign.level].theme;
    const bg = this.background(v.screen === 'title' || v.screen === 'settings' ? 'coast' : theme);
    const time = inMission && world ? world.time + (v.screen === 'intro' ? v.screenTime : 0) : v.time;

    g.save();
    if (inMission && v.campaign.settings.shake && this.fx.shake > 0 && v.screen === 'play') {
      g.translate((Math.random() - 0.5) * this.fx.shake, (Math.random() - 0.5) * this.fx.shake);
    }
    bg.draw(g, time);
    if (inMission && world) this.world(g, v, world, bg);
    else bg.drawClouds(g, time);
    bg.drawWeather(g, time);
    if (v.screen !== 'title') this.fx.draw(g);
    g.restore();

    if (inMission && world) {
      drawHud(g, world, v.time);
      if (world.flash > 0) {
        g.fillStyle = `rgba(255,250,230,${Math.min(0.75, world.flash * 1.5)})`;
        g.fillRect(0, 0, W, H);
      }
    }
    drawScreen(g, v, this.art);
    this.overlays(g, v);
  }

  private overlays(g: Ctx, v: View): void {
    for (const j of v.joining) {
      this.ring(g, j.x, j.y, 100, j.progress, PLAYER_COLORS[j.slot]);
      text(g, 'JOINING', j.x, j.y - 128, 30, PLAYER_COLORS[j.slot], 'center', 900, 4);
    }
    for (const d of v.dwell) this.ring(g, d.x, d.y, 84, d.progress, '#ffffff');
  }

  private ring(g: Ctx, x: number, y: number, r: number, progress: number, color: string): void {
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(0,0,0,0.4)';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = color;
    g.beginPath();
    g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, progress));
    g.stroke();
  }

  private blit(g: Ctx, s: Sprite, x: number, y: number, angle = 0, sx = 1, sy = 1): void {
    g.save();
    g.translate(x, y);
    if (angle) g.rotate(angle);
    if (sx !== 1 || sy !== 1) g.scale(sx, sy);
    g.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
    g.restore();
  }

  private shadow(g: Ctx, s: Sprite, x: number, y: number, angle = 0): void {
    g.save();
    g.translate(x + ALTITUDE_X, y + ALTITUDE_Y);
    if (angle) g.rotate(angle);
    g.drawImage(s.shadow, -s.w * 0.4, -s.h * 0.4, s.w * 0.8, s.h * 0.8);
    g.restore();
  }

  private glow(g: Ctx, img: HTMLCanvasElement, x: number, y: number, w: number, h = w): void {
    g.drawImage(img, x - w / 2, y - h / 2, w, h);
  }

  private world(g: Ctx, v: View, world: World, bg: Background): void {
    const t = world.time;
    const boss = world.boss;

    for (const e of world.enemies) this.shadow(g, this.art.enemies[e.kind], e.x, e.y, e.heading);
    if (boss && boss.dying < 3) {
      if (boss.kind === 'aces') for (const p of boss.parts) p.alive && this.shadow(g, this.art.ace, p.x, p.y, p.heading);
      else this.shadow(g, this.art.bosses[boss.kind], boss.x, boss.y);
    }
    for (const s of world.ships) if (s.alive && s.absent < PARK_AFTER) this.shadow(g, this.art.ship(s.slot, s.loadout), s.x, s.y, s.aim);
    bg.drawClouds(g, t);

    for (const p of world.pickups) {
      const sprite = this.art.pickup(p.kind);
      const bob = Math.sin(p.t * 5);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.35 + bob * 0.15;
      this.glow(g, this.ember, p.x, p.y, 120);
      g.restore();
      this.blit(g, sprite, p.x, p.y, Math.sin(p.t * 2.4) * 0.18, 1 + bob * 0.04, 1 + bob * 0.04);
    }

    if (boss && boss.dying < 3) this.boss(g, boss, t);
    for (const e of world.enemies) this.enemy(g, e, t);

    for (const b of world.bullets) {
      if (b.kind === 'missile') {
        this.blit(g, this.art.enemies.missile, b.x, b.y, Math.atan2(-b.vx, b.vy), 0.62, 0.62);
        if (Math.random() < 0.5) this.fx.trail(b.x, b.y, 'smoke', 40, 24);
        continue;
      }
      const img = this.shots[b.owner] ?? this.shots[0];
      // Power upgrades show in the size of the rounds, Piercing in their length.
      const owner = world.ship(b.owner)?.loadout;
      const power = owner?.power ?? 0;
      const size = b.kind === 'drone' ? 0.6 : (b.kind === 'heavy' ? 1.35 : 1) * (1 + 0.2 * power);
      const stretch = 1 + 0.09 * (owner?.pierce ?? 0);
      g.save();
      g.translate(b.x, b.y);
      g.rotate(Math.atan2(b.vx, -b.vy));
      g.drawImage(img, -12 * size, -20 * size * stretch, 24 * size, 56 * size * stretch);
      g.restore();
      if ((owner?.splash ?? 0) >= 5 && b.kind === 'shot') {
        g.save();
        g.globalCompositeOperation = 'lighter';
        this.glow(g, this.ember, b.x, b.y, 26);
        g.restore();
      }
    }

    for (const s of world.ships) this.ship(g, v, s);
    for (const h of world.hostiles) this.hostile(g, h, t);
    this.lasers(g, world);
    this.beams(g, world);
  }

  private enemy(g: Ctx, e: Enemy, t: number): void {
    const sprite = this.art.enemies[e.kind];
    // jets and missiles leave exhaust
    if (e.kind === 'jet' || e.kind === 'missile') {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const back = e.kind === 'jet' ? 58 : 30;
      const x = e.x + Math.sin(e.heading) * back;
      const y = e.y - Math.cos(e.heading) * back;
      this.glow(g, this.ember, x, y, 30 + Math.random() * 16);
      g.restore();
      if (e.kind === 'missile' && Math.random() < 0.35) this.fx.trail(x, y, 'smoke', -20, 26);
    }
    if (e.kind === 'mine') this.blit(g, sprite, e.x, e.y, e.t * 0.7 + e.seed);
    else this.blit(g, sprite, e.x, e.y, e.heading);

    const props: Partial<Record<Enemy['kind'], [number, number, number][]>> = {
      scout: [[0, 36, 22]],
      fighter: [[0, 44, 26]],
      bomber: [[-72, 42, 22], [-34, 42, 22], [34, 42, 22], [72, 42, 22]],
      supply: [[-62, 40, 20], [-30, 40, 20], [30, 40, 20], [62, 40, 20]],
    };
    const list = props[e.kind];
    if (list) {
      g.save();
      g.translate(e.x, e.y);
      g.rotate(e.heading);
      for (const [x, y, r] of list) this.propeller(g, x, y, r, t * 40 + e.seed);
      g.restore();
    }
    if (e.kind === 'heli') this.rotor(g, e.x, e.y, 76, t * 26);
    if (e.kind === 'mine' && Math.sin(t * 7 + e.seed) > 0) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      this.glow(g, this.orb, e.x, e.y, 36);
      g.restore();
    }
    if (e.flash > 0) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.55;
      this.blit(g, sprite, e.x, e.y, e.heading);
      g.restore();
    }
    if (e.maxHp > 25 && e.hp < e.maxHp && e.kind !== 'supply') {
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(e.x - 40, e.y - e.r - 20, 80, 7);
      g.fillStyle = '#ff6a55';
      g.fillRect(e.x - 39, e.y - e.r - 19, 78 * Math.max(0, e.hp / e.maxHp), 5);
      if (e.hp < e.maxHp * 0.45 && Math.random() < 0.25) this.fx.trail(e.x + (Math.random() - 0.5) * e.r, e.y, 'smoke', -60, 40);
    }
  }

  /** A spinning propeller seen from above: a faint disc with a blurred blade. */
  private propeller(g: Ctx, x: number, y: number, r: number, a: number): void {
    g.fillStyle = 'rgba(220,230,240,0.16)';
    g.beginPath();
    g.ellipse(x, y, r, r * 0.22, 0, 0, Math.PI * 2);
    g.fill();
    const w = r * Math.abs(Math.cos(a));
    g.fillStyle = 'rgba(30,34,40,0.75)';
    g.fillRect(x - w, y - 1.5, w * 2, 3);
  }

  private rotor(g: Ctx, x: number, y: number, r: number, a: number): void {
    g.save();
    g.translate(x, y);
    disc(g, 0, 0, r, 'rgba(210,225,240,0.09)');
    g.rotate(a);
    g.fillStyle = 'rgba(25,30,38,0.7)';
    g.fillRect(-r, -4, r * 2, 8);
    g.fillRect(-4, -r, 8, r * 2);
    g.restore();
    disc(g, x, y, 7, '#10141a');
  }

  private boss(g: Ctx, b: Boss, t: number): void {
    if (b.kind === 'aces') {
      for (const p of b.parts) {
        if (!p.alive) continue;
        g.save();
        g.globalCompositeOperation = 'lighter';
        for (const s of [-22, 22]) this.glow(g, this.ember, p.x + s, p.y - 92, 34 + Math.random() * 18, 60);
        g.restore();
        this.blit(g, this.art.ace, p.x, p.y, p.heading);
        if (p.flash > 0) this.flashPart(g, p);
        if (p.hp < p.maxHp * 0.5 && Math.random() < 0.3) this.fx.trail(p.x, p.y - 30, 'smoke', -80, 56);
      }
      return;
    }
    const sprite = this.art.bosses[b.kind];
    this.blit(g, sprite, b.x, b.y);
    for (const p of b.parts) this.part(g, b, p, t);
    if (b.kind === 'colossus') {
      for (const p of b.parts) if (p.kind === 'engine' && p.alive) this.propeller(g, p.x, p.y + 48, 42, t * 34 + p.dx);
    }
  }

  private flashPart(g: Ctx, p: BossPart): void {
    g.save();
    g.globalCompositeOperation = 'lighter';
    disc(g, p.x, p.y, p.r, radial(g, p.x, p.y, 0, p.r, [[0, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]));
    g.restore();
  }

  private part(g: Ctx, b: Boss, p: BossPart, t: number): void {
    g.save();
    g.translate(p.x, p.y);
    const r = p.r;
    if (!p.alive) {
      disc(g, 0, 0, r * 0.9, radial(g, 0, 0, 0, r * 0.9, [[0, '#050403'], [0.7, 'rgba(20,14,10,0.95)'], [1, 'rgba(20,14,10,0)']]));
      g.restore();
      if (Math.random() < 0.18) this.fx.trail(p.x, p.y, 'fire', -40, r);
      if (Math.random() < 0.22) this.fx.trail(p.x, p.y, 'smoke', -90, r * 1.2);
      return;
    }
    const metal = linear(g, -r, -r, r, r, [[0, '#cdd5df'], [0.5, '#6e7887'], [1, '#262c37']]);
    if (p.kind === 'gun') {
      disc(g, 0, 0, r * 0.82, metal);
      g.strokeStyle = '#0a0c10';
      g.lineWidth = 3;
      g.stroke();
      g.rotate(p.heading);
      for (const x of [-10, 10]) {
        chamfer(g, x - 5, 2, 10, r * 1.05, 3);
        fillStroke(g, '#20252e');
      }
      disc(g, 0, 0, r * 0.36, '#c0392f');
    } else if (p.kind === 'engine') {
      chamfer(g, -r * 0.55, -r, r * 1.1, r * 2, r * 0.4);
      fillStroke(g, metal, '#0a0c10', 3);
      disc(g, 0, r * 0.72, r * 0.34, '#12151b');
      disc(g, 0, -r * 0.4, r * 0.22, `rgba(255,${150 + Math.floor(60 * Math.sin(t * 20 + p.dx))},60,0.9)`);
    } else if (p.kind === 'bay') {
      chamfer(g, -r, -r * 0.7, r * 2, r * 1.4, 14);
      fillStroke(g, metal, '#0a0c10', 3);
      const open = p.cd < 0.8 ? 1 - p.cd / 0.8 : 0;
      g.fillStyle = '#080a0e';
      g.fillRect(-r * 0.72, -r * 0.45, r * 1.44, r * 0.9);
      g.fillStyle = '#5b6575';
      g.fillRect(-r * 0.72, -r * 0.45, r * 0.72 * (1 - open), r * 0.9);
      g.fillRect(r * 0.72 * open, -r * 0.45, r * 0.72 * (1 - open), r * 0.9);
      for (let x = -r * 0.7; x < r * 0.7; x += 22) {
        g.fillStyle = '#ffc233';
        g.fillRect(x, r * 0.5, 11, 5);
      }
    } else if (p.kind === 'pod') {
      chamfer(g, -r, -r, r * 2, r * 2, 18);
      fillStroke(g, metal, '#0a0c10', 3);
      for (const x of [-r * 0.45, 0, r * 0.45]) {
        for (const y of [-r * 0.4, r * 0.4]) {
          disc(g, x, y, r * 0.18, '#10131a');
          disc(g, x, y, r * 0.09, p.cd < 1 ? '#ff5a3c' : '#7a2a22');
        }
      }
    } else if (p.kind === 'core') {
      const armored = coreArmored(b);
      disc(g, 0, 0, r, metal);
      g.strokeStyle = '#05060a';
      g.lineWidth = 4;
      g.stroke();
      const pulse = 0.5 + 0.5 * Math.sin(t * (armored ? 2 : 8));
      const hot = armored ? ['#8fe0ff', '#1d6fb8', '#06203c'] : ['#fff3c4', '#ff6a2c', '#4a0c04'];
      disc(g, 0, 0, r * (0.54 + pulse * 0.05), radial(g, 0, 0, 0, r * 0.6, [[0, hot[0]], [0.5, hot[1]], [1, hot[2]]]));
      if (armored) {
        g.strokeStyle = '#aeb9c9';
        g.lineWidth = r * 0.14;
        for (let i = 0; i < 4; i++) {
          g.beginPath();
          g.arc(0, 0, r * 0.74, t * 0.4 + (i * Math.PI) / 2, t * 0.4 + (i * Math.PI) / 2 + 1);
          g.stroke();
        }
      }
    }
    g.restore();
    if (p.flash > 0) this.flashPart(g, p);
  }

  private ship(g: Ctx, v: View, s: Ship): void {
    if (!s.alive || s.absent >= PARK_AFTER) return;
    const piece = v.seats.some((seat) => seat.slot === s.slot && seat.piece);
    const t = v.time;
    const blink = s.invuln > 0 && Math.sin(t * 28) > 0.2;
    const bank = 1 - Math.min(0.22, Math.abs(s.vx) / 4200);
    g.save();
    g.globalAlpha = s.warp > 0 ? 0.4 : 1;
    g.globalCompositeOperation = 'lighter';
    const scale = piece ? PIECE_SCALE : 1;
    const cos = Math.cos(s.aim);
    const sin = Math.sin(s.aim);
    const thrust = 1 + 0.07 * s.loadout.thrusters;
    engines(s.loadout).forEach(([x, y], i) => {
      const fx = s.x + (x * cos - y * sin) * scale;
      const fy = s.y + (x * sin + y * cos) * scale;
      this.glow(g, this.flame, fx, fy, (i ? 18 : 26) * scale * thrust, ((i ? 34 : 52) + Math.random() * 30) * scale * thrust);
    });
    g.restore();
    g.save();
    g.globalAlpha = blink || s.warp > 0 ? 0.45 : 1;
    this.blit(g, this.art.ship(s.slot, s.loadout), s.x, s.y, s.aim, bank * scale, scale);
    droneOffsets(s.loadout.drones).forEach(([dx, dy], i) => {
      const x = s.x + dx * scale;
      const y = s.y + dy * scale + Math.sin(t * 4 + i * 3) * 5;
      this.blit(g, this.art.players[s.slot], x, y, s.aim, 0.28, 0.28);
    });
    g.restore();
    shipRing(g, s, piece, t);
    if (s.hull === 1 && Math.random() < 0.3) this.fx.trail(s.x, s.y + 40, 'smoke', 160, 34);
  }

  private hostile(g: Ctx, h: Hostile, t: number): void {
    g.save();
    if (h.kind === 'bomb') {
      g.translate(h.x, h.y);
      // The blast circle shows where not to be.
      if (h.life < 0.9) {
        g.strokeStyle = `rgba(255,90,60,${1 - h.life})`;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(0, 0, 105, 0, Math.PI * 2);
        g.stroke();
      }
      const s = 1 + Math.min(0.35, (2.6 - h.life) * 0.12);
      g.scale(s, s);
      g.fillStyle = '#15181d';
      g.beginPath();
      g.ellipse(0, 0, 11, 17, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ffc233';
      g.lineWidth = 2.5;
      g.stroke();
      g.fillStyle = '#5a626d';
      g.fillRect(-11, -24, 22, 8);
      disc(g, 0, 6, 4, Math.sin(t * 18) > 0 ? '#ff4a3a' : '#5a1a14');
    } else if (h.kind === 'orb' || h.kind === 'flak') {
      const s = 30 * (1 + Math.sin(t * 14 + h.x * 0.05) * 0.08);
      this.glow(g, this.orbShot, h.x, h.y, s);
    } else {
      g.translate(h.x, h.y);
      g.rotate(Math.atan2(h.vy, h.vx));
      if (h.kind === 'rocket') {
        g.globalCompositeOperation = 'lighter';
        this.glow(g, this.ember, -30, 0, 54, 26);
        g.globalCompositeOperation = 'source-over';
        this.glow(g, this.rocketShot, 0, 0, 44, 19);
      } else this.glow(g, this.tracerShot, 0, 0, 36, 16);
    }
    g.restore();
  }

  private lasers(g: Ctx, world: World): void {
    for (const l of world.lasers) {
      const ex = l.x + Math.cos(l.angle) * 2400;
      const ey = l.y + Math.sin(l.angle) * 2400;
      g.save();
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(l.x, l.y);
      g.lineTo(ex, ey);
      if (l.warn > 0) {
        g.strokeStyle = `rgba(255,80,80,${0.35 + 0.4 * Math.abs(Math.sin(l.warn * 16))})`;
        g.lineWidth = 3;
        g.setLineDash([16, 14]);
        g.stroke();
      } else {
        g.globalCompositeOperation = 'lighter';
        for (const [width, color] of [[l.width * 1.9, 'rgba(255,40,90,0.28)'], [l.width, 'rgba(255,90,130,0.75)'], [l.width * 0.34, '#ffffff']] as const) {
          g.strokeStyle = color;
          g.lineWidth = width * (0.92 + Math.random() * 0.16);
          g.stroke();
        }
      }
      g.restore();
    }
  }

  /** Player beam lances: a violet core inside the pilot's colour, gone in a blink. */
  private beams(g: Ctx, world: World): void {
    for (const b of world.beams) {
      const a = Math.max(0, Math.min(1, b.life / 0.12));
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(b.x1, b.y1);
      g.lineTo(b.x2, b.y2);
      g.strokeStyle = PLAYER_COLORS[b.slot];
      g.globalAlpha = 0.35 * a;
      g.lineWidth = 13;
      g.stroke();
      g.strokeStyle = '#c77dff';
      g.globalAlpha = 0.8 * a;
      g.lineWidth = 5;
      g.stroke();
      g.strokeStyle = '#ffffff';
      g.globalAlpha = a;
      g.lineWidth = 1.8;
      g.stroke();
      g.restore();
    }
  }
}
