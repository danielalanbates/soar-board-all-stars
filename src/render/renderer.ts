// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import { H, PARK_AFTER, PLAYER_COLORS, W } from '../core/const.ts';
import { coreArmored } from '../core/bosses.ts';
import { LEVELS } from '../core/levels.ts';
import type { Boss, BossPart, Enemy, Hostile, Ship, SimEvent, Theme } from '../core/types.ts';
import type { World } from '../core/world.ts';
import type { View } from '../app/view.ts';
import { Background } from './background.ts';
import { chamfer, disc, fillStroke, linear, radial, seam, setFont, FONT, FONT_DYSLEXIA, text } from './draw.ts';
import type { Ctx } from './draw.ts';
import { foeRound, playerRound, roundSize } from './projectiles.ts';
import { Effects, glowSprite } from './fx.ts';
import { drawHud, setHudScale, shipRing } from './hud.ts';
import { drawScreen } from './screens.ts';
import { droneOffsets, UPGRADES } from '../core/upgrades.ts';
import { Art, CREST_COLORS, engines } from './sprites.ts';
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
  private ember = glowSprite('rgba(255,255,240,1)', 'rgba(255,150,20,0.95)', 64);
  private flame = glowSprite('rgba(255,255,255,1)', 'rgba(80,170,255,0.85)', 64);
  private flames = CREST_COLORS.map((c) => glowSprite('rgba(255,255,255,1)', c, 64));
  private violet = glowSprite('rgba(240,220,255,1)', 'rgba(160,90,255,0.9)', 64);
  private fpsEma = 60;
  private showDamage = false;
  private prevReserves = -1;
  private reservePopT = 0;
  private drawCalls = 0;
  private qualityLow = false;
  private slowFrames = 0;
  private bigSprites = false;
  private bigBullets = false;
  private lastWorld: World | null = null;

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

  private background(theme: Theme): Background {
    if (!this.bg || this.bg.theme !== theme) this.bg = new Background(theme);
    return this.bg;
  }

  handle(events: SimEvent[]): void {
    const before = this.fx.shake;
    this.fx.handle(events, this.showDamage);
    // Blasts shake the screen less the further the squad stands from them.
    if (this.lastWorld && this.fx.shake > before) {
      let factor = 1;
      for (const e of events) {
        if (e.t !== 'explosion') continue;
        let best = Infinity;
        for (const s of this.lastWorld.ships) {
          if (!s.alive) continue;
          best = Math.min(best, Math.hypot(s.x - e.x, s.y - e.y));
        }
        if (Number.isFinite(best)) factor = Math.min(factor, Math.max(0.35, 1 - best / 1600));
      }
      this.fx.shake = before + (this.fx.shake - before) * factor;
    }
  }

  draw(v: View, dt: number): void {
    const g = this.g;
    if (dt > 0) this.fpsEma += (1 / dt - this.fpsEma) * 0.05;
    this.reservePopT = Math.max(0, this.reservePopT - dt * 2.5);
    this.fx.update(v.screen === 'paused' ? 0 : dt);
    g.setTransform(this.el.width / W, 0, 0, this.el.height / H, 0, 0);
    g.imageSmoothingQuality = 'high';

    const world = v.world;
    this.lastWorld = world;
    if (world) {
      if (this.prevReserves >= 0 && world.reserves < this.prevReserves) this.reservePopT = 1;
      this.prevReserves = world.reserves;
    }
    this.showDamage = v.campaign.settings.showDamage;
    this.fx.reducedFlash = v.campaign.settings.reducedFlash;
    this.bigSprites = v.campaign.settings.bigSprites;
    this.bigBullets = v.campaign.settings.bigBullets;
    setFont(v.campaign.settings.dyslexia ? FONT_DYSLEXIA : FONT);
    setHudScale([0.8, 1, 1.2][v.campaign.settings.hudScaleIdx] ?? 1);
    this.drawCalls = 0;
    const q = v.campaign.settings.qualityIdx;
    if (q === 1) this.qualityLow = false;
    else if (q === 2) this.qualityLow = true;
    else if (this.fpsEma < 45) {
      if (++this.slowFrames > 120) this.qualityLow = true;
    } else if (this.fpsEma > 57) {
      this.slowFrames = 0;
      this.qualityLow = false;
    } else this.slowFrames = 0;
    this.fx.budgetScale = this.qualityLow ? 0.4 : 1;
    const inMission = !!world && (v.screen === 'play' || v.screen === 'paused' || v.screen === 'failed' || v.screen === 'intro');
    const theme = world ? world.level.theme : LEVELS[v.campaign.level].theme;
    const bg = this.background(v.screen === 'title' || v.screen === 'settings' ? 'coast' : theme);
    const time = inMission && world ? world.time + (v.screen === 'intro' ? v.screenTime * 6 : 0) : v.time;

    g.save();
    if (inMission && v.campaign.settings.shake > 0 && this.fx.shake > 0 && v.screen === 'play') {
      const mag = this.fx.shake * v.campaign.settings.shake;
      g.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    bg.draw(g, time);
    if (inMission && world) this.world(g, v, world, bg);
    else bg.drawClouds(g, time);
    bg.drawWeather(g, time);
    if (v.screen !== 'title') this.fx.draw(g);
    g.restore();

    if (inMission && world) {
      drawHud(g, world, v.time, this.showDamage, 1 + this.reservePopT * 0.7, v.campaign.settings.reducedFlash);
      if (v.caption) {
        const size = [20, 26, 34][v.campaign.settings.captionSizeIdx] ?? 26;
        const wdt = v.caption.length * size * 0.62 + 48;
        chamfer(g, W / 2 - wdt / 2, H - 150, wdt, size + 24, 10);
        fillStroke(g, 'rgba(5,8,16,0.82)', '#8fb8ef', 1.5);
        text(g, v.caption, W / 2, H - 150 + size * 0.72, size, '#ffffff', 'center', 700);
      }
      // A ship on its last hull paints the screen edge red.
      if (!v.campaign.settings.reducedFlash && world.ships.some((s) => s.alive && s.hull === 1 && s.invuln <= 0)) {
        const grad = radial(g, W / 2, H / 2, Math.min(W, H) * 0.42, Math.max(W, H) * 0.75, [[0, 'rgba(180,20,10,0)'], [1, `rgba(180,20,10,${0.16 + Math.sin(v.time * 6) * 0.05})`]]);
        g.fillStyle = grad;
        g.fillRect(0, 0, W, H);
      }
      if (world.flash > 0) {
        g.fillStyle = `rgba(255,250,230,${Math.min(0.5, world.flash * 1.5)})`;
        g.fillRect(0, 0, W, H);
      }
    }
    drawScreen(g, v, this.art);
    this.overlays(g, v);
    if (v.campaign.settings.showFps) text(g, `${Math.round(this.fpsEma)} FPS${(v.lifts ?? 0) > 0 ? ` · ${(v.lifts)} lifts` : ''} · ${this.drawCalls} calls`, W - 24, 112, 24, '#ffffff', 'right', 700, 1);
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
    this.drawCalls++;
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
    for (const s of world.ships) if (s.alive && s.absent < PARK_AFTER) this.shadow(g, this.art.ship(s.slot, s.loadout, v.campaign.arrows[s.slot]), s.x, s.y, s.aim);
    bg.drawClouds(g, t);

    for (const p of world.pickups) {
      const sprite = this.art.pickup(p.kind);
      const bob = Math.sin(p.t * 5);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.35 + bob * 0.15;
      this.glow(g, this.ember, p.x, p.y, p.epic ? 170 : 120);
      g.restore();
      // A ground shadow and a magnet streak tie the crate to the world.
      g.save();
      g.globalAlpha = 0.18;
      g.fillStyle = '#000000';
      g.beginPath();
      g.ellipse(p.x, p.y + 52, 30, 9, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
      for (const s of world.ships) {
        if (!s.alive) continue;
        const radius = s.loadout.magnet >= 10 ? 2000 : 260 + 38 * s.loadout.magnet;
        const d = Math.hypot(s.x - p.x, s.y - p.y);
        if (d < radius && d > 80) {
          g.save();
          g.globalAlpha = s.loadout.magnet > 0 ? 0.22 : 0.1;
          g.strokeStyle = s.loadout.magnet > 0 ? '#ffffff' : PLAYER_COLORS[s.slot];
          g.lineWidth = s.loadout.magnet > 0 ? 2.2 : 1.5;
          g.setLineDash([8, 10]);
          g.beginPath();
          g.moveTo(p.x, p.y);
          g.lineTo(s.x, s.y);
          g.stroke();
          g.setLineDash([]);
          g.restore();
        }
      }
      // Crates blink in their last seconds before ageing out (steadily under Calm FX).
      const calm = v.campaign.settings.reducedFlash;
      if (calm || !(p.t > 11 && Math.floor(p.t * 6) % 2 === 0)) {
        const es = (p.epic ? 1.18 : 1) * (1 + bob * 0.04);
        this.blit(g, sprite, p.x, p.y, Math.sin(p.t * 2.4) * 0.18, es, es);
      }
      // A crate names itself to whichever pilot is close enough to reach it.
      let nearShip = false;
      for (const s of world.ships) {
        if (s.alive && (s.x - p.x) ** 2 + (s.y - p.y) ** 2 < 500 * 500) { nearShip = true; break; }
      }
      if (nearShip) {
        const TEMP: Partial<Record<typeof p.kind, string>> = { ghost: 'GHOST', brake: 'TIME BRAKE', lance: 'LANCE', halo: '2X SCORE' };
        const label = p.kind === 'repair' ? 'REPAIR' : (TEMP[p.kind] ?? UPGRADES[p.kind as keyof typeof UPGRADES]?.name.toUpperCase() ?? p.kind.toUpperCase());
        text(g, p.epic ? `${label} x2` : label, p.x, p.y - 58, 19, '#ffffff', 'center', 800, 2);
      }
      // Age ring once a crate is past half its life; edge arrow when it leaves the sky.
      if (p.t > 5) {
        g.save();
        g.strokeStyle = 'rgba(255,255,255,0.55)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(p.x, p.y, 40, -Math.PI / 2, -Math.PI / 2 + (Math.min(p.t, 14) / 14) * Math.PI * 2);
        g.stroke();
        g.restore();
      }
      if (p.y > H - 30) {
        const ax = Math.max(50, Math.min(W - 50, p.x));
        g.save();
        g.globalAlpha = 0.55 + Math.sin(t * 8) * 0.25;
        g.fillStyle = '#ffb13b';
        g.beginPath();
        g.moveTo(ax - 18, H - 64);
        g.lineTo(ax + 18, H - 64);
        g.lineTo(ax, H - 36);
        g.closePath();
        g.fill();
        g.restore();
      }
    }

    if (boss && boss.dying < 3) this.boss(g, boss, t);
    for (const e of world.enemies) this.enemy(g, e, t);

    for (const b of world.bullets) {
      const owner = world.ship(b.owner)?.loadout;
      const power = owner?.power ?? 0;
      const pierce = owner?.pierce ?? 0;
      const splash = owner?.splash ?? 0;
      if (b.kind === 'missile') {
        const img = playerRound(b.owner, 'missile');
        const size = 0.9 * (1 + 0.08 * power) * (this.bigSprites ? 1.25 : 1) * (this.bigBullets ? 1.25 : 1);
        const ang = Math.atan2(-b.vx, b.vy);
        g.save();
        g.globalCompositeOperation = 'lighter';
        this.glow(g, this.ember, b.x - Math.sin(ang) * -34 * size, b.y + Math.cos(ang) * -34 * size, 40 * size);
        g.restore();
        g.save();
        g.translate(b.x, b.y);
        g.rotate(ang);
        g.drawImage(img, -18 * size, -30 * size, 36 * size, 60 * size);
        g.restore();
        // Seeker rounds closing on a ship get a warning pip.
        if (world.ships.some((s) => s.alive && (s.x - b.x) ** 2 + (s.y - b.y) ** 2 < 420 * 420)) {
          g.save();
          g.fillStyle = '#ff5040';
          g.strokeStyle = 'rgba(255,255,255,0.9)';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(b.x, b.y - 44);
          g.lineTo(b.x + 13, b.y - 22);
          g.lineTo(b.x - 13, b.y - 22);
          g.closePath();
          g.fill();
          g.stroke();
          g.restore();
        }
        if (Math.random() < 0.6) this.fx.trail(b.x, b.y, 'smoke', 40, 26);
        if (Math.random() < 0.5) this.fx.trail(b.x, b.y, 'fire', 30, 18);
        // Corner brackets mark whatever this missile is steering toward.
        let near: Enemy | null = null;
        let nd = 900 * 900;
        for (const e of world.enemies) {
          if (e.dead || e.kind === 'supply') continue;
          const dd = (e.x - b.x) ** 2 + (e.y - b.y) ** 2;
          if (dd < nd) {
            nd = dd;
            near = e;
          }
        }
        if (near) {
          const r = near.r + 16;
          const c = 16;
          g.save();
          g.strokeStyle = PLAYER_COLORS[b.owner] ?? 'rgba(255,255,255,0.85)';
          g.globalAlpha = 0.9;
          g.lineWidth = 3;
          for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
            g.beginPath();
            g.moveTo(near.x + sx * r, near.y + sy * r - sy * c);
            g.lineTo(near.x + sx * r, near.y + sy * r);
            g.lineTo(near.x + sx * r - sx * c, near.y + sy * r);
            g.stroke();
          }
          g.restore();
        }
        continue;
      }
      if (b.kind === 'drone') {
        const img = playerRound(b.owner, 'drone');
        const pulse = 1 + Math.sin(t * 14 + b.x * 0.05) * 0.12;
        const size = 0.72 * (1 + 0.12 * power) * pulse * (this.bigSprites ? 1.25 : 1) * (this.bigBullets ? 1.25 : 1);
        g.save();
        g.globalCompositeOperation = 'lighter';
        this.glow(g, this.ember, b.x, b.y, 44 * size);
        g.restore();
        g.save();
        g.translate(b.x, b.y);
        g.rotate(t * 6 + b.x * 0.01);
        g.drawImage(img, -18 * size, -18 * size, 36 * size, 36 * size);
        g.restore();
        g.save();
        g.globalAlpha = 0.7;
        g.strokeStyle = PLAYER_COLORS[b.owner] ?? '#ffffff';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(b.x, b.y, 20 * size + 6, t * 4, t * 4 + Math.PI * 1.4);
        g.stroke();
        g.restore();
        continue;
      }
      if (b.kind === 'flak') {
        const img = playerRound(b.owner, 'flak');
        const size = 1.35 * (1 + 0.12 * power) * (this.bigSprites ? 1.25 : 1) * (this.bigBullets ? 1.25 : 1);
        g.save();
        g.globalCompositeOperation = 'lighter';
        this.glow(g, this.ember, b.x, b.y, 52 * size);
        g.restore();
        g.save();
        g.translate(b.x, b.y);
        g.rotate(t * 9 + b.life * 3);
        g.drawImage(img, -21 * size, -21 * size, 42 * size, 42 * size);
        g.restore();
        if (Math.random() < 0.35) this.fx.trail(b.x, b.y, 'fire', 60, 12);
        continue;
      }
      if (b.kind === 'heavy') {
        const img = playerRound(b.owner, 'heavy');
        const size = 1.3 * (1 + 0.2 * power) * (this.bigSprites ? 1.25 : 1) * (this.bigBullets ? 1.25 : 1);
        const stretch = 1 + 0.05 * pierce;
        if (Math.random() < 0.4) this.fx.trail(b.x, b.y, 'smoke', 120, 18);
        g.save();
        g.globalCompositeOperation = 'lighter';
        this.glow(g, this.ember, b.x, b.y, 40 * size);
        g.restore();
        g.save();
        g.translate(b.x, b.y);
        g.rotate(Math.atan2(b.vx, -b.vy));
        g.drawImage(img, -16 * size, -24 * size * stretch, 32 * size, 48 * size * stretch);
        g.restore();
        if (splash >= 3) {
          g.save();
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = 0.5;
          this.glow(g, this.ember, b.x, b.y, 30 + splash * 4);
          g.restore();
        }
        continue;
      }
      const img = playerRound(b.owner, 'shot');
      // Power upgrades show in the size of the rounds, Piercing in their length.
      const size = roundSize('shot') * (1 + 0.2 * power) * (this.bigSprites ? 1.25 : 1) * (this.bigBullets ? 1.25 : 1);
      const stretch = 1 + 0.09 * pierce;
      g.save();
      g.globalCompositeOperation = 'lighter';
      this.glow(g, this.ember, b.x, b.y, 20 * size);
      g.restore();
      g.save();
      g.translate(b.x, b.y);
      g.rotate(Math.atan2(b.vx, -b.vy));
      g.drawImage(img, -12 * size, -28 * size * stretch, 24 * size, 56 * size * stretch);
      g.restore();
      if (splash >= 5) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        this.glow(g, this.ember, b.x, b.y, 26);
        g.restore();
      } else if (pierce >= 4) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        this.glow(g, this.violet, b.x, b.y, 22);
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
      if (e.kind === 'jet' && Math.random() < 0.3) this.fx.trail(x, y, 'smoke', 60, 20);
    }
    if (e.elite) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      this.glow(g, this.ember, e.x, e.y, e.r * 2.4);
      g.restore();
    }
    // Stealth flickers, but a ship's aim cone pins it into plain sight.
    let stealthAlpha = 1;
    if (e.kind === 'stealth') {
      stealthAlpha = Math.sin(t * 3 + e.seed) > 0 ? 0.85 : 0.15;
      for (const s of this.lastWorld?.ships ?? []) {
        if (!s.alive) continue;
        const dx = e.x - s.x;
        const dy = e.y - s.y;
        if (dx * dx + dy * dy > 900 * 900) continue;
        let diff = Math.atan2(dx, -dy) - s.aim;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < 0.35) stealthAlpha = 1;
      }
    }
    g.save();
    g.globalAlpha = stealthAlpha;
    const bs = this.bigSprites ? 1.14 : 1;
    if (e.kind === 'mine') this.blit(g, sprite, e.x, e.y, e.t * 0.7 + e.seed, bs, bs);
    else this.blit(g, sprite, e.x, e.y, e.heading, bs, bs);
    g.restore();
    if ((e.shield ?? 0) > 0) {
      g.save();
      g.strokeStyle = 'rgba(110,205,255,0.75)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(e.x, e.y, e.r + 12, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    if (e.kind === 'bomber' && e.fireCd < 0.4) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      this.glow(g, this.ember, e.x, e.y + 30, 40);
      g.restore();
    }
    if (e.mode === 'formation' && e.timer < 2.2 && Math.random() < 0.3) {
      this.fx.trail(e.x, e.y - 10, 'smoke', -40, 20);
    }
    if (e.mode === 'formation' && e.timer < 0.6) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      this.glow(g, this.ember, e.x, e.y - 24, 26);
      g.restore();
    }
    if (e.kind === 'jet' && e.mode === 'leave' && e.vy > 400) {
      g.save();
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(e.x - 22, e.y - 84);
      g.lineTo(e.x, e.y - 62);
      g.lineTo(e.x + 22, e.y - 84);
      g.stroke();
      g.restore();
    }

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
    if (e.hp < e.maxHp && e.kind !== 'supply' && (e.maxHp > 25 || e.kind === 'stealth')) {
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(e.x - 40, e.y - e.r - 20, 80, 7);
      g.fillStyle = '#ff6a55';
      g.fillRect(e.x - 39, e.y - e.r - 19, 78 * Math.max(0, e.hp / e.maxHp), 5);
      if (e.hp < e.maxHp * 0.45 && Math.random() < 0.25) this.fx.trail(e.x + (Math.random() - 0.5) * e.r, e.y, 'smoke', -60, 40);
    } else if (e.hp < e.maxHp * 0.5 && e.kind !== 'supply' && Math.random() < 0.16) {
      this.fx.trail(e.x, e.y - e.r * 0.5, 'smoke', -50, 30);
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
        if (p.hp < p.maxHp) {
          g.fillStyle = 'rgba(0,0,0,0.6)';
          g.fillRect(p.x - 34, p.y - p.r - 20, 68, 6);
          g.fillStyle = '#ff6a55';
          g.fillRect(p.x - 33, p.y - p.r - 19, 66 * Math.max(0, p.hp / p.maxHp), 4);
        }
        if (p.hp < p.maxHp * 0.5 && Math.random() < 0.3) this.fx.trail(p.x, p.y - 30, 'smoke', -80, 56);
      }
      return;
    }
    const sprite = this.art.bosses[b.kind];
    this.blit(g, sprite, b.x, b.y);
    for (const p of b.parts) this.part(g, b, p, t);
    // The designated target wears a marker so the squad shares one aim.
    if (this.lastWorld?.taggedPart) {
      const tp = this.lastWorld.taggedPart;
      if (tp.alive) {
        g.save();
        g.fillStyle = '#ffd27a';
        const bobY = Math.sin(t * 6) * 5;
        g.beginPath();
        g.moveTo(tp.x, tp.y - tp.r - 34 + bobY);
        g.lineTo(tp.x + 15, tp.y - tp.r - 58 + bobY);
        g.lineTo(tp.x - 15, tp.y - tp.r - 58 + bobY);
        g.closePath();
        g.fill();
        g.restore();
      }
    }
    // Per-part hull bars, a persistent damage tint, and exposed-core glow.
    for (const p of b.parts) {
      if (!p.alive || p.hp >= p.maxHp) continue;
      const wdt = p.r * 1.7;
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.fillRect(p.x - wdt / 2, p.y - p.r - 20, wdt, 6);
      g.fillStyle = '#ff6a55';
      g.fillRect(p.x - wdt / 2 + 1, p.y - p.r - 19, (wdt - 2) * Math.max(0, p.hp / p.maxHp), 4);
      g.save();
      g.globalAlpha = 0.3 * (1 - p.hp / p.maxHp);
      disc(g, p.x, p.y, p.r * 0.82, '#1a0d08');
      g.restore();
    }
    const corePart = b.parts.find((p) => p.kind === 'core');
    if (corePart?.alive && !coreArmored(b)) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      this.glow(g, this.ember, corePart.x, corePart.y, corePart.r * (1.6 + Math.sin(t * 6) * 0.25));
      g.restore();
    }
    for (const p of b.parts) {
      if (p.kind !== 'bay' || !p.alive) continue;
      if ((p.disabledT ?? 0) > 0) {
        g.save();
        g.strokeStyle = 'rgba(255,90,70,0.9)';
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(p.x - 18, p.y - 18);
        g.lineTo(p.x + 18, p.y + 18);
        g.moveTo(p.x + 18, p.y - 18);
        g.lineTo(p.x - 18, p.y + 18);
        g.stroke();
        g.restore();
      } else if (p.cd < 0.5) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        this.glow(g, this.ember, p.x, p.y + 16, 60);
        g.restore();
      }
    }
    if (b.kind === 'leviathan' && b.t % 7 > 4.5 && corePart) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      this.glow(g, this.orb, corePart.x, corePart.y + 60, 70);
      g.restore();
    }
    if (b.entering) {
      g.save();
      g.strokeStyle = `rgba(255,120,90,${0.35 + Math.sin(t * 8) * 0.2})`;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(b.x, Math.max(b.y, 0), 320, 0, Math.PI * 2);
      g.stroke();
      const ax = Math.max(60, Math.min(W - 60, b.x));
      g.fillStyle = 'rgba(255,150,110,0.9)';
      g.beginPath();
      g.moveTo(ax - 20, 52);
      g.lineTo(ax + 20, 52);
      g.lineTo(ax, 84);
      g.closePath();
      g.fill();
      g.restore();
    }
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
    // Parts wear the boss's own paint, so no flat steel panel sits on a
    // painted hull (the Colossus bay read as a plain gray rectangle).
    const PAINT: Record<string, [string, string, string]> = {
      colossus: ['#b3ba94', '#6c7356', '#272b1f'],
      zeppelin: ['#c8ab90', '#7d5a44', '#221812'],
      carrier: ['#cdd5df', '#66748a', '#161c28'],
      leviathan: ['#aeb8cc', '#4a5468', '#12151f'],
    };
    const [pl, pm, pd] = PAINT[b.kind] ?? PAINT.carrier;
    const metal = linear(g, -r, -r, r, r, [[0, pl], [0.5, pm], [1, pd]]);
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
      // Riveted frame and panel seams keep the housing reading as part of the hull.
      seam(g, [-r * 0.92, -r * 0.58, r * 0.92, -r * 0.58], 'rgba(0,0,0,0.35)', 2);
      seam(g, [-r * 0.92, r * 0.58, r * 0.92, r * 0.58], 'rgba(0,0,0,0.35)', 2);
      for (const rx of [-r * 0.88, -r * 0.44, 0, r * 0.44, r * 0.88]) disc(g, rx, -r * 0.58, 2.4, 'rgba(0,0,0,0.45)');
      const open = p.cd < 0.8 ? 1 - p.cd / 0.8 : 0;
      g.fillStyle = '#07090c';
      g.fillRect(-r * 0.72, -r * 0.45, r * 1.44, r * 0.9);
      // Doors match the hull paint and carry a centre seam and hazard lip.
      g.fillStyle = pm;
      g.fillRect(-r * 0.72, -r * 0.45, r * 0.72 * (1 - open), r * 0.9);
      g.fillRect(r * 0.72 * open, -r * 0.45, r * 0.72 * (1 - open), r * 0.9);
      g.fillStyle = 'rgba(0,0,0,0.4)';
      g.fillRect(-1.5, -r * 0.45, 3, r * 0.9);
      g.fillStyle = '#c8362c';
      g.fillRect(-r * 0.72, r * 0.38, r * 1.44, 3);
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
    if (!s.alive) {
      // A wreck shows the revive channel, or the respawn countdown, so the squad can read it.
      if (v.world && v.world.revivesUsed < 2) {
        this.ring(g, s.x, s.y, 72, s.revive, PLAYER_COLORS[s.slot]);
        text(g, 'HOLD POSITION TO REVIVE', s.x, s.y - 96, 22, PLAYER_COLORS[s.slot], 'center', 800, 2);
      } else if (s.respawn > 0) {
        this.ring(g, s.x, s.y, 72, 1 - s.respawn / 3, PLAYER_COLORS[s.slot]);
        text(g, `BACK IN ${Math.ceil(s.respawn)}`, s.x, s.y - 96, 22, PLAYER_COLORS[s.slot], 'center', 800, 2);
      }
      return;
    }
    // Damage direction: a red arc on the side the hit came from.
    if (s.hitDirT > 0) {
      g.save();
      g.globalAlpha = Math.min(1, s.hitDirT / 0.5) * 0.9;
      g.strokeStyle = '#ff5040';
      g.lineWidth = 6;
      g.beginPath();
      g.arc(s.x, s.y, 58, s.hitDir - 0.55 - Math.PI / 2, s.hitDir + 0.55 - Math.PI / 2);
      g.stroke();
      g.restore();
    }
    // Bomb-charge ring contracts onto the ship while the warn charge runs.
    if (s.bombCharge > 0 && v.campaign.settings.showChargeFx) {
      g.save();
      g.strokeStyle = '#ffb13b';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(s.x, s.y, 40 + s.bombCharge * 60, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    if (s.absent >= PARK_AFTER) {
      // A parked ship leaves its return marker where the arrow was lifted.
      const pulse = 0.5 + Math.sin(v.time * 5) * 0.2;
      g.save();
      g.globalAlpha = pulse;
      g.strokeStyle = PLAYER_COLORS[s.slot];
      g.lineWidth = 4;
      g.setLineDash([16, 12]);
      g.beginPath();
      g.arc(s.liftX, s.liftY, 66, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      text(g, 'RETURN ARROW', s.liftX, s.liftY - 86, 20, PLAYER_COLORS[s.slot], 'center', 800, 2);
      g.restore();
      return;
    }
    const piece = v.seats.some((seat) => seat.slot === s.slot && seat.piece);
    const t = v.time;
    const blink = s.invuln > 0 && Math.sin(t * 28) > 0.2;
    const bank = 1 - Math.min(0.22, Math.abs(s.vx) / 4200);
    g.save();
    const overlapped = (v.world?.ships ?? []).some((o) => o !== s && o.alive && o.slot < s.slot && (o.x - s.x) ** 2 + (o.y - s.y) ** 2 < 44 * 44);
    g.globalAlpha = s.warp > 0 ? 0.4 : overlapped ? 0.55 : 1;
    g.globalCompositeOperation = 'lighter';
    const scale = piece ? PIECE_SCALE : 1;
    const cos = Math.cos(s.aim);
    const sin = Math.sin(s.aim);
    const thrust = 1 + 0.07 * s.loadout.thrusters;
    const speedStretch = 1 + Math.min(0.6, Math.abs(s.vx) / 900);
    const crestIdx = v.campaign.arrows[s.slot]?.crest ?? 0;
    const flameImg = this.flames[crestIdx] ?? this.flame;
    engines(s.loadout).forEach(([x, y], i) => {
      const fx = s.x + (x * cos - y * sin) * scale;
      const fy = s.y + (x * sin + y * cos) * scale;
      this.glow(g, flameImg, fx, fy, (i ? 18 : 26) * scale * thrust, ((i ? 34 : 52) + Math.random() * 30) * scale * thrust * speedStretch);
    });
    if (Math.abs(s.vx) > 260 && Math.random() < 0.45) {
      const tipColor = CREST_COLORS[crestIdx] ?? PLAYER_COLORS[s.slot];
      g.save();
      g.globalAlpha = 0.35;
      g.strokeStyle = tipColor;
      g.lineWidth = 2.5 * scale;
      for (const side of [-1, 1]) {
        const wx = s.x + (side * 62 * cos - 38 * sin) * scale;
        const wy = s.y + (side * 62 * sin + 38 * cos) * scale;
        g.beginPath();
        g.moveTo(wx, wy);
        g.lineTo(wx - s.vx * 0.04, wy + 24 * scale);
        g.stroke();
      }
      g.restore();
    }
    if (s.muzzleT > 0) {
      const mx = s.x + Math.sin(s.aim) * 56 * scale;
      const my = s.y - Math.cos(s.aim) * 56 * scale;
      const big = s.loadout.cannon >= 6 || s.loadout.flak > 0 || s.loadout.missiles > 0;
      this.glow(g, this.ember, mx, my, (big ? 74 : 54) * scale);
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.8;
      disc(g, mx, my, (big ? 10 : 7) * scale, '#ffffff');
      disc(g, mx, my, (big ? 18 : 13) * scale, PLAYER_COLORS[s.slot]);
      g.restore();
    }
    g.restore();
    g.save();
    g.globalAlpha = blink || s.warp > 0 ? 0.45 : 1;
    const warpY = s.warp > 0 ? 1 + s.warp * 0.25 : 1;
    this.blit(g, this.art.ship(s.slot, s.loadout, v.campaign.arrows[s.slot]), s.x, s.y + s.kick * 3, s.aim, bank * scale, scale * warpY);
    droneOffsets(s.loadout.drones).forEach(([dx, dy], i) => {
      const x = s.x + dx * scale;
      const y = s.y + dy * scale + Math.sin(t * 4 + i * 3) * 5;
      this.blit(g, this.art.players[s.slot], x, y, s.aim, 0.28, 0.28);
    });
    if (s.hull === 1) {
      // A cracked canopy warns the pilot is one hit from down.
      g.save();
      g.translate(s.x, s.y + s.kick * 3);
      g.rotate(s.aim);
      g.strokeStyle = 'rgba(10,10,14,0.65)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(-6 * scale, -58 * scale);
      g.lineTo(2 * scale, -42 * scale);
      g.lineTo(-4 * scale, -30 * scale);
      g.moveTo(2 * scale, -42 * scale);
      g.lineTo(12 * scale, -34 * scale);
      g.stroke();
      g.restore();
    }
    g.restore();
    // Bomb stock pips ride under the tail; the magnet ring shows the pull reach.
    if (s.loadout.magnet > 0) {
      const radius = s.loadout.magnet >= 10 ? 2000 : 260 + 38 * s.loadout.magnet;
      const inReach = (v.world?.pickups ?? []).some((p) => (p.x - s.x) ** 2 + (p.y - s.y) ** 2 < (radius + 80) ** 2);
      if (inReach) {
        g.save();
        g.globalAlpha = 0.12;
        g.strokeStyle = PLAYER_COLORS[s.slot];
        g.lineWidth = 3;
        g.beginPath();
        g.arc(s.x, s.y, Math.min(radius, 1400), 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
    }
    for (let i = 0; i < Math.min(s.loadout.bombs, 5); i++) {
      disc(g, s.x - 24 + i * 12, s.y + 42 * scale, 4, '#ffb13b');
    }
    shipRing(g, s, piece, t);
    // New pilots get a faint aim guide through their first minute of mission one.
    if (v.world && v.world.levelIndex === 0 && v.world.time < 45) {
      g.save();
      g.strokeStyle = 'rgba(255,255,255,0.18)';
      g.lineWidth = 2;
      g.setLineDash([10, 14]);
      g.beginPath();
      g.moveTo(s.x + Math.sin(s.aim) * 60 * scale, s.y - Math.cos(s.aim) * 60 * scale);
      g.lineTo(s.x + Math.sin(s.aim) * 240 * scale, s.y - Math.cos(s.aim) * 240 * scale);
      g.stroke();
      g.restore();
    }
    if (s.hitT > 0) {
      const grad = radial(g, s.x, s.y, 30, 320, [[0, 'rgba(255,255,255,0)'], [1, PLAYER_COLORS[s.slot]]]);
      g.save();
      g.globalAlpha = Math.min(0.22, s.hitT * 0.55);
      g.fillStyle = grad;
      g.fillRect(s.x - 320, s.y - 320, 640, 640);
      g.restore();
    }
    if (s.hull === 1 && Math.random() < 0.3) this.fx.trail(s.x, s.y + 40, 'smoke', 160, 34);
  }

  private hostile(g: Ctx, h: Hostile, t: number): void {
    g.save();
    if (h.kind === 'bomb') {
      // The blast circle shows where not to be: thin outer ring plus filled danger disc.
      if (h.life < 0.9) {
        const k = 1 - h.life;
        g.save();
        g.globalAlpha = 0.16 * k + 0.06;
        disc(g, h.x, h.y, 105, 'rgba(255,90,60,0.5)');
        g.restore();
        g.strokeStyle = `rgba(255,90,60,${0.35 + 0.65 * k})`;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(h.x, h.y, 105, 0, Math.PI * 2);
        g.stroke();
        g.save();
        g.strokeStyle = `rgba(255,210,120,${0.5 * k})`;
        g.lineWidth = 8;
        g.setLineDash([24, 18]);
        g.lineDashOffset = -t * 60;
        g.beginPath();
        g.arc(h.x, h.y, 92, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
      const s = 1 + Math.min(0.35, (2.6 - h.life) * 0.12);
      const img = foeRound('bomb');
      g.save();
      g.translate(h.x, h.y);
      g.scale(s, s);
      g.drawImage(img, -16, -22, 32, 44);
      disc(g, 0, 6, 4 + Math.sin(t * 18) * 1, Math.sin(t * 18) > 0 ? '#ff4a3a' : '#5a1a14');
      g.restore();
      g.save();
      g.globalAlpha = 0.5 + Math.sin(t * 18) * 0.3;
      g.fillStyle = '#ffb13b';
      g.beginPath();
      g.moveTo(h.x - 7, h.y - 30);
      g.lineTo(h.x + 7, h.y - 30);
      g.lineTo(h.x, h.y - 40);
      g.closePath();
      g.fill();
      g.restore();
    } else if (h.kind === 'orb') {
      const pulse = 1 + Math.sin(t * 14 + h.x * 0.05) * 0.12;
      const img = foeRound('orb');
      const s = 30 * pulse;
      g.save();
      g.globalCompositeOperation = 'lighter';
      this.glow(g, this.orb, h.x, h.y, s * 1.7);
      g.restore();
      g.drawImage(img, h.x - 18 * pulse, h.y - 18 * pulse, 36 * pulse, 36 * pulse);
      g.save();
      g.globalAlpha = 0.55;
      g.strokeStyle = '#ff7ab0';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(h.x, h.y, 22 * pulse, t * 3, t * 3 + Math.PI * 1.5);
      g.stroke();
      g.restore();
    } else if (h.kind === 'flak') {
      const img = foeRound('flak');
      const spin = t * 7 + h.x * 0.02;
      const pulse = 1 + Math.sin(t * 11 + h.y * 0.05) * 0.1;
      g.save();
      g.globalCompositeOperation = 'lighter';
      this.glow(g, this.ember, h.x, h.y, 44 * pulse);
      g.restore();
      g.save();
      g.translate(h.x, h.y);
      g.rotate(spin);
      g.drawImage(img, -21 * pulse, -21 * pulse, 42 * pulse, 42 * pulse);
      g.restore();
    } else {
      g.translate(h.x, h.y);
      g.rotate(Math.atan2(h.vy, h.vx));
      if (h.kind === 'rocket') {
        const img = foeRound('rocket');
        g.save();
        g.globalCompositeOperation = 'lighter';
        this.glow(g, this.ember, -46, 0, 60, 26);
        this.glow(g, this.ember, -30, 0, 30, 16);
        g.restore();
        g.drawImage(img, -28, -12, 56, 24);
        disc(g, -30, 0, 2.5 + Math.random() * 2, '#ffffff');
        if (Math.random() < 0.5) this.fx.trail(h.x, h.y, 'fire', -40, 16);
      } else {
        const img = foeRound('tracer');
        g.save();
        g.globalCompositeOperation = 'lighter';
        this.glow(g, this.ember, -6, 0, 40, 20);
        g.restore();
        const stretch = 1 + Math.min(0.8, Math.hypot(h.vx, h.vy) / 900);
        g.save();
        g.scale(stretch, 1);
        g.drawImage(img, -23, -10, 46, 20);
        g.restore();
        g.save();
        g.fillStyle = '#ffffff';
        g.fillRect(2, -1.5, 18, 3);
        g.restore();
      }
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
        const calm = this.fx.reducedFlash ? 0.55 : 1;
        const blink = 0.35 + 0.4 * Math.abs(Math.sin(l.warn * 16));
        g.strokeStyle = `rgba(255,80,80,${blink * calm})`;
        g.lineWidth = 3;
        g.setLineDash([16, 14]);
        g.stroke();
        g.setLineDash([]);
        // Warning chevrons march toward the source so the lane reads as directional.
        g.strokeStyle = `rgba(255,190,120,${blink * calm})`;
        g.lineWidth = 5;
        for (let i = 1; i <= 4; i++) {
          const f = ((world.time * 1.6 + i / 4) % 1) * 480;
          const cx = l.x + Math.cos(l.angle) * f;
          const cy = l.y + Math.sin(l.angle) * f;
          const px = -Math.sin(l.angle);
          const py = Math.cos(l.angle);
          g.beginPath();
          g.moveTo(cx + px * 14, cy + py * 14);
          g.lineTo(cx, cy);
          g.lineTo(cx - px * 14, cy - py * 14);
          g.stroke();
        }
        g.save();
        g.globalCompositeOperation = 'lighter';
        this.glow(g, this.ember, l.x, l.y, 60 + blink * 30);
        g.restore();
      } else {
        g.save();
        g.globalCompositeOperation = 'lighter';
        this.glow(g, this.ember, l.x, l.y, l.width * 4);
        g.restore();
        g.globalCompositeOperation = 'lighter';
        const shimmer = 0.92 + Math.random() * 0.16;
        const halo = l.width * 2.6;
        g.strokeStyle = 'rgba(255,40,90,0.22)';
        g.lineWidth = halo * shimmer;
        g.stroke();
        g.strokeStyle = 'rgba(255,90,130,0.7)';
        g.lineWidth = l.width * shimmer;
        g.stroke();
        g.strokeStyle = 'rgba(255,180,200,0.85)';
        g.lineWidth = Math.max(2, l.width * 0.55 * shimmer);
        g.stroke();
        g.strokeStyle = '#ffffff';
        g.lineWidth = Math.max(1.5, l.width * 0.22);
        g.setLineDash([26, 18]);
        g.lineDashOffset = -world.time * 300;
        g.stroke();
        g.setLineDash([]);
        // Impact bloom where the ray leaves the mount.
        g.save();
        g.globalCompositeOperation = 'lighter';
        this.glow(g, this.orb, ex, ey, l.width * 3);
        g.restore();
      }
      g.restore();
    }
  }

  /** Player beam lances: pilot fringe, violet core, white hairline, endpoint bursts. */
  private beams(g: Ctx, world: World): void {
    for (const b of world.beams) {
      const a = Math.max(0, Math.min(1, b.life / 0.16));
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.lineCap = 'round';
      // Muzzle and impact bursts anchor the lance at both ends.
      this.glow(g, this.violet, b.x1, b.y1, 70 * a + 20);
      this.glow(g, this.violet, b.x2, b.y2, 90 * a + 20);
      g.beginPath();
      g.moveTo(b.x1, b.y1);
      g.lineTo(b.x2, b.y2);
      g.strokeStyle = PLAYER_COLORS[b.slot];
      g.globalAlpha = 0.32 * a;
      g.lineWidth = 16;
      g.stroke();
      g.strokeStyle = '#c77dff';
      g.globalAlpha = 0.75 * a;
      g.lineWidth = 7;
      g.stroke();
      g.strokeStyle = '#f3e8ff';
      g.globalAlpha = 0.9 * a;
      g.lineWidth = 3;
      g.setLineDash([18, 12]);
      g.lineDashOffset = -world.time * 600;
      g.stroke();
      g.setLineDash([]);
      g.strokeStyle = '#ffffff';
      g.globalAlpha = a;
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(b.x1, b.y1);
      g.lineTo(b.x2, b.y2);
      g.stroke();
      g.restore();
    }
  }
}
