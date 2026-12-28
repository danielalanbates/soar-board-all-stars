// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Scrolling terrain for each mission, generated once per theme and tiled vertically.
import { H, W } from '../core/const.ts';
import { makeRng, range } from '../core/rng.ts';
import type { Rng } from '../core/rng.ts';
import type { Theme } from '../core/types.ts';
import { canvas, disc, linear, oval, radial } from './draw.ts';
import type { Ctx } from './draw.ts';

const TH = 1440;

/** Draws something three times so it wraps cleanly across the tile seam. */
function wrap(y: number, paint: (y: number) => void): void {
  for (const off of [-TH, 0, TH]) paint(y + off);
}

function blob(x: number, y: number, r: number, rng: Rng, jag = 0.35): [number, number][] {
  const pts: [number, number][] = [];
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const d = r * (1 + range(rng, -jag, jag));
    pts.push([x + Math.cos(a) * d * 1.25, y + Math.sin(a) * d]);
  }
  return pts;
}

function trace(g: Ctx, pts: [number, number][], dx: number, dy: number, grow: number, cx: number, cy: number): void {
  const at = (i: number): [number, number] => {
    const [x, y] = pts[i % pts.length];
    return [cx + (x - cx) * grow + dx, cy + (y - cy) * grow + dy];
  };
  g.beginPath();
  const [ax, ay] = at(0);
  const [bx, by] = at(1);
  g.moveTo((ax + bx) / 2, (ay + by) / 2);
  for (let i = 1; i <= pts.length; i++) {
    const [px, py] = at(i);
    const [nx, ny] = at(i + 1);
    g.quadraticCurveTo(px, py, (px + nx) / 2, (py + ny) / 2);
  }
  g.closePath();
}

function coast(g: Ctx, rng: Rng): void {
  g.fillStyle = linear(g, 0, 0, W, 0, [[0, '#0b4a78'], [0.5, '#0f6394'], [1, '#0a426d']]);
  g.fillRect(0, 0, W, TH);
  for (let i = 0; i < 40; i++) {
    const x = range(rng, 0, W);
    const y = range(rng, 0, TH);
    const r = range(rng, 90, 260);
    wrap(y, (yy) => oval(g, x, yy, r * 1.4, r * 0.8, radial(g, x, yy, 0, r * 1.4, [[0, 'rgba(10,40,80,0.28)'], [1, 'rgba(10,40,80,0)']])));
  }
  g.lineCap = 'round';
  for (let i = 0; i < 900; i++) {
    const x = range(rng, 0, W);
    const y = range(rng, 0, TH);
    const w = range(rng, 8, 30);
    const a = range(rng, 0.06, 0.2);
    wrap(y, (yy) => {
      g.strokeStyle = `rgba(190,235,255,${a})`;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x - w, yy);
      g.quadraticCurveTo(x, yy - 5, x + w, yy);
      g.stroke();
    });
  }
  for (let i = 0; i < 7; i++) {
    const x = range(rng, 100, W - 100);
    const y = (i / 7) * TH + range(rng, 0, 120);
    const r = range(rng, 50, 130);
    const seed = Math.floor(range(rng, 1, 1e6));
    wrap(y, (yy) => {
      const r2 = makeRng(seed);
      const pts = blob(x, yy, r, r2);
      trace(g, pts, 0, 0, 1.45, x, yy);
      g.fillStyle = 'rgba(80,210,210,0.28)';
      g.fill();
      trace(g, pts, 0, 0, 1.2, x, yy);
      g.fillStyle = 'rgba(190,245,235,0.45)';
      g.fill();
      trace(g, pts, 0, 0, 1.05, x, yy);
      g.fillStyle = '#e6d39a';
      g.fill();
      trace(g, pts, -3, -5, 0.82, x, yy);
      g.fillStyle = '#3f8a45';
      g.fill();
      trace(g, pts, -10, -14, 0.46, x, yy);
      g.fillStyle = '#4f9d4c';
      g.fill();
      for (let t = 0; t < r / 3; t++) {
        const tx = x + range(r2, -r * 0.8, r * 0.8);
        const ty = yy + range(r2, -r * 0.55, r * 0.55);
        disc(g, tx + 5, ty + 6, 8, 'rgba(10,40,20,0.35)');
        disc(g, tx, ty, 8, radial(g, tx - 3, ty - 3, 0, 10, [[0, '#7fcf5f'], [1, '#1f5c2a']]));
      }
    });
  }
}

function canyon(g: Ctx, rng: Rng): void {
  g.fillStyle = linear(g, 0, 0, W, 0, [[0, '#b4632f'], [0.5, '#c97d3f'], [1, '#a9582b']]);
  g.fillRect(0, 0, W, TH);
  for (let i = 0; i < 2600; i++) {
    const x = range(rng, 0, W);
    const y = range(rng, 0, TH);
    const s = range(rng, 1.5, 5);
    const c = rng() < 0.5 ? 'rgba(90,35,10,0.25)' : 'rgba(255,215,150,0.22)';
    wrap(y, (yy) => disc(g, x, yy, s, c));
  }
  // winding river in its own ravine
  const river = (width: number, color: string, dx: number) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.beginPath();
    for (let y = -40; y <= TH + 40; y += 20) {
      const k = (y / TH) * Math.PI * 2;
      const x = W * 0.52 + Math.sin(k) * 260 + Math.sin(k * 3) * 80 + dx;
      if (y === -40) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  };
  river(190, 'rgba(70,24,8,0.55)', 14);
  river(160, '#8b4422', 0);
  river(70, '#2f8a92', 0);
  river(24, 'rgba(190,245,245,0.35)', -8);
  for (let i = 0; i < 16; i++) {
    const left = i % 2 === 0;
    const x = left ? range(rng, 0, 560) : range(rng, W - 560, W);
    const y = (i / 16) * TH + range(rng, 0, 80);
    const r = range(rng, 60, 160);
    const seed = Math.floor(range(rng, 1, 1e6));
    wrap(y, (yy) => {
      const pts = blob(x, yy, r, makeRng(seed), 0.45);
      trace(g, pts, 30, 40, 1.02, x, yy);
      g.fillStyle = 'rgba(60,20,6,0.45)';
      g.fill();
      const layers = ['#8a3f1e', '#a9542a', '#c46c36', '#d98a4a'];
      layers.forEach((color, k) => {
        trace(g, pts, -k * 6, -k * 8, 1 - k * 0.17, x, yy);
        g.fillStyle = color;
        g.fill();
        g.strokeStyle = 'rgba(255,205,140,0.35)';
        g.lineWidth = 2;
        g.stroke();
      });
    });
  }
}

function city(g: Ctx, rng: Rng): void {
  g.fillStyle = '#0a0f1f';
  g.fillRect(0, 0, W, TH);
  const bw = 160;
  const bh = 160;
  for (let row = 0; row < TH / bh; row++) {
    for (let col = 0; col < W / bw; col++) {
      const x = col * bw + 14;
      const y = row * bh + 14;
      const n = rng() < 0.3 ? 4 : rng() < 0.5 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const w = n === 4 ? 62 : n === 2 ? 62 : 132;
        const h = n === 4 ? 62 : 132;
        const bx = x + (n >= 2 && i % 2 === 1 ? 70 : 0);
        const by = y + (n === 4 && i >= 2 ? 70 : 0);
        const lift = range(rng, 4, 18);
        g.fillStyle = 'rgba(0,0,0,0.55)';
        g.fillRect(bx + lift, by + lift, w, h);
        const tone = Math.floor(range(rng, 22, 46));
        g.fillStyle = `rgb(${tone},${tone + 8},${tone + 30})`;
        g.fillRect(bx, by, w, h);
        g.fillStyle = 'rgba(255,255,255,0.07)';
        g.fillRect(bx, by, w, 4);
        for (let wx = bx + 8; wx < bx + w - 6; wx += 14) {
          for (let wy = by + 10; wy < by + h - 6; wy += 14) {
            if (rng() < 0.22) {
              g.fillStyle = rng() < 0.8 ? 'rgba(255,205,105,0.85)' : 'rgba(140,215,255,0.8)';
              g.fillRect(wx, wy, 5, 5);
            }
          }
        }
        if (rng() < 0.12) disc(g, bx + w / 2, by + h / 2, 5, '#ff4d5e');
      }
    }
  }
  // traffic
  for (let col = 1; col < W / bw; col++) {
    const x = col * bw;
    for (let y = 0; y < TH; y += 34) {
      if (rng() < 0.3) {
        const up = rng() < 0.5;
        g.fillStyle = up ? '#ff5a4a' : '#fff2c4';
        g.fillRect(x + (up ? 3 : -7), y, 4, 11);
      }
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = range(rng, 0, W);
    const y = range(rng, 0, TH);
    const r = range(rng, 90, 220);
    const color = rng() < 0.6 ? '255,170,70' : '90,150,255';
    wrap(y, (yy) => disc(g, x, yy, r, radial(g, x, yy, 0, r, [[0, `rgba(${color},0.17)`], [1, `rgba(${color},0)`]])));
  }
}

function arctic(g: Ctx, rng: Rng): void {
  g.fillStyle = linear(g, 0, 0, W, 0, [[0, '#b9cfe0'], [0.5, '#d9e8f2'], [1, '#aec5da']]);
  g.fillRect(0, 0, W, TH);
  for (let i = 0; i < 14; i++) {
    const x = range(rng, 0, W);
    const y = (i / 14) * TH + range(rng, 0, 60);
    const r = range(rng, 60, 170);
    const water = i % 3 === 0;
    const seed = Math.floor(range(rng, 1, 1e6));
    wrap(y, (yy) => {
      const r2 = makeRng(seed);
      const pts = blob(x, yy, r, r2, 0.5);
      if (water) {
        trace(g, pts, 0, 0, 1.1, x, yy);
        g.fillStyle = '#f4fbff';
        g.fill();
        trace(g, pts, 0, 0, 0.98, x, yy);
        g.fillStyle = '#1d4b73';
        g.fill();
        for (let k = 0; k < 6; k++) {
          oval(g, x + range(r2, -r, r), yy + range(r2, -r * 0.6, r * 0.6), range(r2, 8, 26), range(r2, 6, 16), '#e8f4fb');
        }
      } else {
        // ridge lit from the upper left
        trace(g, pts, 26, 30, 1, x, yy);
        g.fillStyle = 'rgba(60,100,150,0.3)';
        g.fill();
        trace(g, pts, 0, 0, 1, x, yy);
        g.fillStyle = '#c4d6e6';
        g.fill();
        trace(g, pts, -14, -16, 0.66, x, yy);
        g.fillStyle = '#eef6fc';
        g.fill();
        trace(g, pts, -24, -28, 0.3, x, yy);
        g.fillStyle = '#ffffff';
        g.fill();
      }
    });
  }
  // pine stands, each tree with its shadow on the snow
  for (let grove = 0; grove < 34; grove++) {
    const gx = range(rng, 0, W);
    const gy = range(rng, 0, TH);
    const trees = Math.floor(range(rng, 4, 13));
    for (let i = 0; i < trees; i++) {
      const x = gx + range(rng, -70, 70);
      const y = gy + range(rng, -45, 45);
      const h = range(rng, 9, 17);
      wrap(y, (yy) => {
        const pine = (dx: number, dy: number, color: string, k: number) => {
          g.fillStyle = color;
          g.beginPath();
          g.moveTo(x + dx, yy + dy - h * k);
          g.lineTo(x + dx + h * 0.55 * k, yy + dy + h * 0.4);
          g.lineTo(x + dx - h * 0.55 * k, yy + dy + h * 0.4);
          g.fill();
        };
        pine(7, 6, 'rgba(70,105,140,0.35)', 1);
        pine(0, 0, '#3c6576', 1);
        pine(-1, -3, '#5b8794', 0.6);
      });
    }
  }
}

function strato(g: Ctx, rng: Rng): void {
  g.fillStyle = linear(g, 0, 0, W, 0, [[0, '#0b0b2a'], [0.5, '#171246'], [1, '#090a24']]);
  g.fillRect(0, 0, W, TH);
  for (let i = 0; i < 30; i++) {
    const x = range(rng, 0, W);
    const y = range(rng, 0, TH);
    const r = range(rng, 160, 420);
    const color = ['120,70,220', '40,110,210', '200,70,140'][i % 3];
    wrap(y, (yy) => disc(g, x, yy, r, radial(g, x, yy, 0, r, [[0, `rgba(${color},0.2)`], [1, `rgba(${color},0)`]])));
  }
  for (let i = 0; i < 420; i++) {
    const x = range(rng, 0, W);
    const y = range(rng, 0, TH);
    const s = rng() < 0.05 ? 2.6 : range(rng, 0.6, 1.6);
    const a = range(rng, 0.35, 1);
    wrap(y, (yy) => disc(g, x, yy, s, `rgba(235,240,255,${a})`));
  }
}

function cloudTile(theme: Theme, rng: Rng): HTMLCanvasElement {
  const [c, g] = canvas(W, TH);
  if (theme === 'city') return c;
  const tint = theme === 'canyon' ? '255,222,190' : theme === 'strato' ? '175,165,255' : '255,255,255';
  const count = theme === 'strato' ? 14 : theme === 'arctic' ? 12 : 9;
  for (let i = 0; i < count; i++) {
    const x = range(rng, -100, W + 100);
    const y = range(rng, 0, TH);
    const seed = Math.floor(range(rng, 1, 1e6));
    wrap(y, (yy) => {
      const r2 = makeRng(seed);
      for (let p = 0; p < 16; p++) {
        const px = x + range(r2, -160, 160);
        const py = yy + range(r2, -60, 60);
        const r = range(r2, 45, 110);
        disc(g, px, py, r, radial(g, px, py, 0, r, [[0, `rgba(${tint},0.17)`], [0.6, `rgba(${tint},0.08)`], [1, `rgba(${tint},0)`]]));
      }
    });
  }
  return c;
}

export class Background {
  private ground: HTMLCanvasElement;
  private clouds: HTMLCanvasElement;
  readonly theme: Theme;

  constructor(theme: Theme) {
    this.theme = theme;
    const rng = makeRng(theme.length * 977 + theme.charCodeAt(0));
    const [c, g] = canvas(W, TH);
    ({ coast, canyon, city, arctic, strato })[theme](g, rng);
    this.ground = c;
    this.clouds = cloudTile(theme, rng);
  }

  private tile(g: Ctx, img: HTMLCanvasElement, offset: number): void {
    const y = ((offset % TH) + TH) % TH;
    for (let at = y - TH; at < H; at += TH) g.drawImage(img, 0, Math.floor(at));
  }

  draw(g: Ctx, time: number): void {
    this.tile(g, this.ground, time * 60);
    if (this.theme === 'city') this.searchlights(g, time);
  }

  /** Passes over the aircraft shadows but under the aircraft. */
  drawClouds(g: Ctx, time: number): void {
    if (this.theme !== 'city') this.tile(g, this.clouds, time * 150);
  }

  drawWeather(g: Ctx, time: number): void {
    if (this.theme === 'coast') {
      // Passing showers slant across the patrol route.
      g.strokeStyle = 'rgba(190,215,255,0.35)';
      g.lineWidth = 2;
      g.beginPath();
      for (let i = 0; i < 90; i++) {
        const x = (((i * 431.7 - time * 260) % W) + W) % W;
        const y = (i * 167.3 + time * 900) % H;
        g.moveTo(x, y);
        g.lineTo(x - 12, y + 26);
      }
      g.stroke();
      return;
    }
    if (this.theme === 'canyon') {
      // Dust sheets race along the canyon floor.
      g.fillStyle = 'rgba(232,196,140,0.28)';
      for (let i = 0; i < 60; i++) {
        const x = (((i * 389.1 + time * 520) % W) + W) % W;
        const y = 620 + ((i * 211.7) % 380);
        g.fillRect(x, y, 46 + (i % 4) * 18, 3);
      }
      return;
    }
    if (this.theme === 'strato') {
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const f = ((time * 0.12 + i / 3) % 1 + 1) % 1;
        const x = W * (0.85 - f * 0.7) + i * 160;
        const y = H * (0.08 + f * 0.4);
        g.strokeStyle = `rgba(200,220,255,${0.7 * (1 - f)})`;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 90 * (1 - f) + 20, y - 40 * (1 - f) - 8);
        g.stroke();
        disc(g, x, y, 3.4, `rgba(235,240,255,${0.9 * (1 - f) + 0.1})`);
      }
      g.restore();
      return;
    }
    if (this.theme !== 'arctic') return;
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 130; i++) {
      const speed = 260 + (i % 5) * 90;
      const x = (((i * 347.7 - time * 120) % W) + W) % W;
      const y = (i * 191.3 + time * speed) % H;
      const s = 1.5 + (i % 3);
      g.fillRect(x, y, s, s * 1.8);
    }
  }

  private searchlights(g: Ctx, time: number): void {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const x = 260 + i * 470;
      const a = -Math.PI / 2 + Math.sin(time * 0.45 + i * 2) * 0.55;
      g.save();
      g.translate(x, H + 40);
      g.rotate(a);
      g.fillStyle = linear(g, 0, 0, 900, 0, [[0, 'rgba(190,220,255,0.17)'], [1, 'rgba(190,220,255,0)']]);
      g.beginPath();
      g.moveTo(0, -8);
      g.lineTo(900, -90);
      g.lineTo(900, 90);
      g.lineTo(0, 8);
      g.fill();
      g.restore();
    }
    g.restore();
  }
}
