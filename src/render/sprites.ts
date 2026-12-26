// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Every aircraft, boss and pickup is original vector art, painted once into a cache.
import { PLAYER_COLORS, PLAYER_DARK } from '../core/const.ts';
import type { BossKind, EnemyKind, Loadout, PickupKind } from '../core/types.ts';
import { newLoadout, UPGRADE_KEYS, upgradeCount } from '../core/upgrades.ts';
import { canvas, chamfer, disc, fillStroke, linear, mirror, oval, poly, radial, seam, text } from './draw.ts';
import type { Ctx } from './draw.ts';

export interface Sprite {
  img: HTMLCanvasElement;
  /** Flat dark silhouette used for the ground shadow. */
  shadow: HTMLCanvasElement;
  w: number;
  h: number;
}

const SS = 2; // supersampling

function sprite(w: number, h: number, paint: (g: Ctx) => void): Sprite {
  const [img, g] = canvas(w * SS, h * SS);
  g.scale(SS, SS);
  g.translate(w / 2, h / 2);
  g.lineJoin = 'round';
  paint(g);
  const [shadow, s] = canvas(img.width, img.height);
  s.drawImage(img, 0, 0);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = 'rgba(2,8,20,0.34)';
  s.fillRect(0, 0, shadow.width, shadow.height);
  return { img, shadow, w, h };
}

const skin = (g: Ctx, w: number, light: string, mid: string, dark: string): CanvasGradient =>
  linear(g, -w / 2, -w / 4, w / 2, w / 4, [[0, light], [0.45, mid], [1, dark]]);

function canopy(g: Ctx, x: number, y: number, rx: number, ry: number): void {
  oval(g, x, y, rx, ry, linear(g, x - rx, y - ry, x + rx, y + ry, [[0, '#e9fbff'], [0.4, '#5fb7e8'], [1, '#0d2a4a']]));
  g.strokeStyle = 'rgba(6,14,26,0.8)';
  g.lineWidth = 1.6;
  g.stroke();
  oval(g, x - rx * 0.3, y - ry * 0.35, rx * 0.22, ry * 0.28, 'rgba(255,255,255,0.75)');
}

function roundel(g: Ctx, x: number, y: number, r: number, ring: string, center: string): void {
  disc(g, x, y, r, '#f4f1e6');
  disc(g, x, y, r * 0.74, ring);
  disc(g, x, y, r * 0.34, center);
}

/** Exhaust positions, shared with the flames the renderer draws. */
export function engines(l: Loadout): [number, number][] {
  const out: [number, number][] = [[0, 74]];
  if (l.rate >= 2) out.push([-20, 72], [20, 72]);
  if (l.rate >= 4) out.push([-36, 66], [36, 66]);
  return out;
}

/** Where the wing's leading edge sits at a given distance from the centre line. */
const wingEdge = (x: number): number => -12 + ((x - 14) / 48) * 46;

const steel = (g: Ctx, x0: number, x1: number): CanvasGradient =>
  linear(g, x0, 0, x1, 0, [[0, '#f2f5fa'], [0.45, '#9aa7ba'], [1, '#4a5566']]);

function orb(g: Ctx, x: number, y: number, r: number, color: string): void {
  disc(g, x, y, r, radial(g, x, y, 0, r, [[0, '#ffffff'], [0.45, color], [1, 'rgba(10,20,40,0.9)']]));
}

/**
 * The player's arrow: a swept delta fighter, nose up. Every upgrade it carries
 * is bolted on where it can be seen.
 */
function playerShip(slot: number, l: Loadout): Sprite {
  const color = PLAYER_COLORS[slot];
  const dark = PLAYER_DARK[slot];
  const earned = upgradeCount(l);
  return sprite(220, 210, (g) => {
    // A well-armed ship grows longer wings, then forward canards.
    if (earned >= 6) {
      mirror(g, [0, 22, 56, 28, 94, 52, 94, 64, 58, 48, 0, 44]);
      fillStroke(g, skin(g, 190, color, color, dark));
      for (const s of [-1, 1]) seam(g, [s * 58, 30, s * 93, 53], 'rgba(255,255,255,0.85)', 2);
    }
    if (earned >= 14) {
      mirror(g, [0, -46, 10, -42, 36, -24, 36, -16, 8, -24]);
      fillStroke(g, skin(g, 70, color, color, dark));
      for (const s of [-1, 1]) seam(g, [s * 10, -42, s * 36, -24], 'rgba(255,255,255,0.85)', 1.8);
    }
    // rockets slung under the wings, noses ahead of the leading edge
    for (const s of [-1, 1]) {
      for (let i = 0; i < l.missiles; i++) {
        const x = s * (24 + i * 14);
        const nose = wingEdge(Math.abs(x)) - 26;
        poly(g, [x - 4.5, nose + 11, x, nose, x + 4.5, nose + 11]);
        fillStroke(g, '#e5484d', 'rgba(8,12,20,0.8)', 1.2);
        chamfer(g, x - 4.5, nose + 11, 9, 34, 1.5);
        fillStroke(g, '#f4f1e6', 'rgba(8,12,20,0.8)', 1.2);
      }
    }
    // wings
    mirror(g, [0, -26, 14, -12, 62, 34, 64, 46, 24, 40, 10, 48]);
    fillStroke(g, skin(g, 130, color, color, dark));
    // leading edge highlight
    seam(g, [14, -12, 62, 34], 'rgba(255,255,255,0.8)', 2.2);
    seam(g, [-14, -12, -62, 34], 'rgba(255,255,255,0.9)', 2.2);
    seam(g, [20, 8, 30, 40], 'rgba(0,0,0,0.3)');
    seam(g, [-20, 8, -30, 40], 'rgba(0,0,0,0.3)');
    // gold stripes: one for each step of power
    for (const s of [-1, 1]) {
      for (let i = 0; i < l.power; i++) seam(g, [s * 16, -1 + i * 9, s * 54, 34 + i * 4], '#ffd54a', 3.5);
    }
    // armor: plating along the leading edges at the second level
    if (l.armor >= 2) {
      for (const s of [-1, 1]) {
        poly(g, [s * 16, -10, s * 62, 34, s * 60, 42, s * 14, 1]);
        fillStroke(g, steel(g, s * 14, s * 62), '#1a2130', 1.6);
        for (const k of [0.2, 0.5, 0.8]) disc(g, s * (15 + k * 45), -4 + k * 43, 1.6, '#1a2130');
      }
    }
    // guns
    const barrel = (x: number, top: number, width: number) => {
      chamfer(g, x - width / 2, top, width, 36, 2);
      fillStroke(g, '#c9d3df', 'rgba(8,12,20,0.85)', 1.4);
      g.fillStyle = '#20252e';
      g.fillRect(x - width / 2 - 1, top - 3, width + 2, 6);
      // glowing coils: one for each step of fire rate
      g.fillStyle = '#ffb02e';
      for (let i = 0; i < l.rate; i++) g.fillRect(x - width / 2 - 2, top + 7 + i * 6, width + 4, 3);
    };
    const wingGuns = [[], [44], [46], [38, 58], [38, 58]][l.cannon - 1];
    for (const x of wingGuns) for (const s of [-1, 1]) barrel(s * x, wingEdge(x) - 18, 7);
    // tail planes
    mirror(g, [0, 26, 10, 30, 28, 58, 26, 64, 8, 56]);
    fillStroke(g, dark);
    // side boosters come with a faster gun cycle
    for (const [x, y] of engines(l).slice(1)) {
      chamfer(g, x - 6, y - 26, 12, 24, 3);
      fillStroke(g, steel(g, x - 6, x + 6), 'rgba(8,12,20,0.85)', 1.4);
    }
    if (l.cannon % 2 === 1) barrel(0, -92, l.cannon === 5 ? 13 : 7);
    // fuselage
    mirror(g, [0, -70, 6, -54, 12, -28, 15, 6, 13, 40, 8, 60, 0, 62]);
    fillStroke(g, linear(g, -15, 0, 15, 0, [[0, '#ffffff'], [0.35, '#d5dfec'], [1, '#6f7f96']]));
    // nose and spine in the player's colour
    mirror(g, [0, -70, 6, -54, 8, -44, 0, -40]);
    fillStroke(g, color, 'rgba(8,12,20,0.7)', 1.4);
    mirror(g, [0, 4, 6, 14, 4, 46, 0, 52]);
    fillStroke(g, color, 'rgba(8,12,20,0.5)', 1);
    if (l.armor >= 1) {
      for (const s of [-1, 1]) {
        poly(g, [s * 9, -14, s * 19, -6, s * 20, 34, s * 10, 44]);
        fillStroke(g, steel(g, s * 9, s * 20), '#1a2130', 1.6);
        for (const y of [-6, 12, 30]) disc(g, s * 14.5, y, 1.6, '#1a2130');
      }
    }
    canopy(g, 0, -20, 7.5, 18);
    // nozzle
    chamfer(g, -9, 58, 18, 10, 3);
    fillStroke(g, '#39424f');
    // magnet: a horseshoe on the spine that grows with each level
    if (l.magnet > 0) {
      const r = 5 + l.magnet * 1.6;
      g.lineCap = 'butt';
      g.beginPath();
      g.moveTo(-r, 40);
      g.lineTo(-r, 30);
      g.arc(0, 30, r, Math.PI, 0);
      g.lineTo(r, 40);
      g.strokeStyle = '#8a6cff';
      g.lineWidth = 4 + l.magnet;
      g.stroke();
      g.fillStyle = '#ff6a5a';
      for (const s of [-1, 1]) g.fillRect(s * r - (4 + l.magnet) / 2, 38, 4 + l.magnet, 6);
    }
    for (const side of [-1, 1]) {
      disc(g, side * 30, 27, 9.5, '#f4f1e6');
      text(g, String(slot + 1), side * 30, 28, 14, dark, 'center', 900);
    }
    // power also lights the nose
    if (l.power > 0) orb(g, 0, -66, 3 + l.power * 1.7, '#ffc21a');
    // shield emitters: wingtips, then tail, then nose
    const emitters = [[64, 42], [27, 60], [13, -40]].slice(0, l.shield);
    for (const [x, y] of emitters) for (const s of [-1, 1]) orb(g, s * x, y, 7, '#35a7ff');
  });
}

function scout(): Sprite {
  return sprite(110, 90, (g) => {
    mirror(g, [0, -6, 50, -2, 52, 8, 46, 14, 0, 16]);
    fillStroke(g, skin(g, 100, '#b9c46a', '#7c8a35', '#3f4a16'));
    mirror(g, [0, -36, 18, -30, 20, -24, 0, -20]);
    fillStroke(g, '#6b7830');
    mirror(g, [0, -38, 6, -26, 10, 6, 9, 26, 5, 34, 0, 35]);
    fillStroke(g, linear(g, -10, 0, 10, 0, [[0, '#c8d27a'], [1, '#4d5a1e']]));
    canopy(g, 0, -2, 5, 9);
    disc(g, 0, 33, 8, '#2b2f22');
    for (const s of [-1, 1]) roundel(g, s * 34, 6, 6.5, '#c8362c', '#f6d64a');
  });
}

function fighter(): Sprite {
  return sprite(130, 110, (g) => {
    g.beginPath();
    g.moveTo(0, -4);
    g.bezierCurveTo(34, -10, 66, -4, 60, 12);
    g.bezierCurveTo(52, 24, 20, 22, 0, 22);
    g.bezierCurveTo(-20, 22, -52, 24, -60, 12);
    g.bezierCurveTo(-66, -4, -34, -10, 0, -4);
    fillStroke(g, skin(g, 120, '#9aa7a0', '#52625c', '#243029'));
    mirror(g, [0, -42, 22, -40, 24, -30, 0, -24]);
    fillStroke(g, '#3d4a45');
    mirror(g, [0, -46, 7, -32, 14, 4, 13, 30, 9, 40, 0, 41]);
    fillStroke(g, linear(g, -14, 0, 14, 0, [[0, '#a9b8b0'], [1, '#2b3833']]));
    mirror(g, [0, 26, 12, 27, 11, 38, 0, 40]);
    fillStroke(g, '#c8362c');
    canopy(g, 0, 0, 6, 12);
    disc(g, 0, 41, 9, '#1c211f');
    for (const s of [-1, 1]) {
      roundel(g, s * 40, 9, 8, '#1c211f', '#c8362c');
      seam(g, [s * 22, -2, s * 24, 20]);
      chamfer(g, s * 26 - 2, 14, 4, 14, 1);
      fillStroke(g, '#14181a');
    }
  });
}

function jet(): Sprite {
  return sprite(110, 130, (g) => {
    mirror(g, [0, -6, 52, -36, 54, -24, 16, 24, 0, 30]);
    fillStroke(g, skin(g, 100, '#d5dbe4', '#8b95a6', '#46505f'));
    mirror(g, [0, -40, 26, -56, 26, -46, 6, -28]);
    fillStroke(g, '#5d6776');
    mirror(g, [0, -48, 8, -38, 12, -4, 8, 36, 0, 60]);
    fillStroke(g, linear(g, -12, 0, 12, 0, [[0, '#eef2f7'], [1, '#555f70']]));
    canopy(g, 0, 22, 5.5, 15);
    mirror(g, [0, -52, 7, -46, 6, -40, 0, -40]);
    fillStroke(g, '#20252d');
    for (const s of [-1, 1]) {
      seam(g, [s * 12, 0, s * 44, -26]);
      disc(g, s * 30, -10, 5, '#d63a2f');
    }
  });
}

function bomber(): Sprite {
  return sprite(240, 180, (g) => {
    mirror(g, [0, -10, 112, -2, 114, 14, 100, 22, 0, 28]);
    fillStroke(g, skin(g, 230, '#a89a7e', '#6e6350', '#36302a'));
    mirror(g, [0, -70, 44, -66, 46, -54, 0, -48]);
    fillStroke(g, '#564d3f');
    for (const s of [-1, 1]) {
      for (const x of [34, 72]) {
        chamfer(g, s * x - 11, -6, 22, 46, 7);
        fillStroke(g, linear(g, s * x - 11, 0, s * x + 11, 0, [[0, '#b3a68a'], [1, '#37312a']]));
        disc(g, s * x, 40, 7, '#171512');
      }
      roundel(g, s * 94, 10, 9, '#8d1f1f', '#171512');
    }
    mirror(g, [0, -76, 12, -60, 20, -10, 20, 40, 14, 64, 0, 74]);
    fillStroke(g, linear(g, -20, 0, 20, 0, [[0, '#c4b696'], [0.5, '#847760'], [1, '#3a3329']]));
    canopy(g, 0, 56, 10, 13);
    for (const y of [-36, -8, 20]) seam(g, [-18, y, 18, y]);
    disc(g, 0, -2, 9, '#2b2822');
    disc(g, 0, -2, 4, '#6b6458');
  });
}

function blimp(): Sprite {
  return sprite(210, 240, (g) => {
    mirror(g, [0, -96, 74, -112, 78, -86, 30, -56]);
    fillStroke(g, '#7a2e2a');
    oval(g, 0, -4, 66, 108, linear(g, -66, -20, 66, 30, [[0, '#e8e2d4'], [0.4, '#b9b0a0'], [1, '#55504a']]));
    g.strokeStyle = 'rgba(10,10,14,0.7)';
    g.lineWidth = 2;
    g.stroke();
    for (const k of [0.3, 0.68]) {
      g.beginPath();
      g.ellipse(0, -4, 66 * k, 108, 0, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(60,50,40,0.35)';
      g.stroke();
    }
    for (const y of [-58, 0, 52]) seam(g, [-60, y, 60, y], 'rgba(60,50,40,0.3)');
    mirror(g, [0, 0, 60, -8, 62, 8, 0, 18]);
    fillStroke(g, 'rgba(160,40,36,0.92)');
    chamfer(g, -18, 58, 36, 52, 9);
    fillStroke(g, linear(g, -18, 0, 18, 0, [[0, '#8b8175'], [1, '#2f2b27']]));
    for (const y of [70, 84, 98]) disc(g, 0, y, 4, '#ffd36a');
    roundel(g, 0, -52, 17, '#1d1b19', '#c8362c');
  });
}

function heli(): Sprite {
  return sprite(120, 150, (g) => {
    chamfer(g, -5, -70, 10, 66, 3);
    fillStroke(g, '#46505a');
    mirror(g, [0, -64, 24, -62, 22, -54, 0, -52]);
    fillStroke(g, '#333c45');
    mirror(g, [0, -20, 40, -6, 42, 8, 16, 10]);
    fillStroke(g, '#3b4650');
    for (const s of [-1, 1]) {
      chamfer(g, s * 38 - 6, -12, 12, 30, 5);
      fillStroke(g, '#1e252c');
    }
    mirror(g, [0, -24, 18, -10, 21, 22, 12, 46, 0, 52]);
    fillStroke(g, linear(g, -21, 0, 21, 0, [[0, '#93a0ab'], [0.5, '#566270'], [1, '#232a32']]));
    canopy(g, 0, 28, 11, 17);
    disc(g, 0, 6, 8, '#14191e');
    disc(g, 14, -2, 3.5, '#ff5a3c');
  });
}

function drone(): Sprite {
  return sprite(70, 70, (g) => {
    mirror(g, [0, -18, 30, -24, 26, -4, 8, 22, 0, 26]);
    fillStroke(g, linear(g, -30, -20, 30, 20, [[0, '#7c6a8f'], [1, '#241c33']]));
    disc(g, 0, 0, 10, '#171220');
    disc(g, 0, 2, 6, radial(g, 0, 2, 0, 6, [[0, '#fff2c0'], [0.4, '#ff6a3c'], [1, '#8a1010']]));
  });
}

function mine(): Sprite {
  return sprite(90, 90, (g) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.save();
      g.rotate(a);
      poly(g, [24, -6, 42, 0, 24, 6]);
      fillStroke(g, '#8a929c');
      g.restore();
    }
    disc(g, 0, 0, 29, radial(g, -9, -10, 2, 34, [[0, '#8d97a5'], [0.5, '#3d4550'], [1, '#12161c']]));
    g.strokeStyle = 'rgba(0,0,0,0.8)';
    g.lineWidth = 2;
    g.stroke();
    g.beginPath();
    g.arc(0, 0, 18, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(255,200,60,0.85)';
    g.setLineDash([7, 7]);
    g.lineWidth = 4;
    g.stroke();
    g.setLineDash([]);
  });
}

function missile(): Sprite {
  return sprite(40, 70, (g) => {
    mirror(g, [0, -22, 14, -28, 6, -8]);
    fillStroke(g, '#b32d22');
    mirror(g, [0, -26, 6, -22, 6, 16, 0, 30]);
    fillStroke(g, linear(g, -6, 0, 6, 0, [[0, '#ffffff'], [1, '#7a828e']]));
    mirror(g, [0, 16, 6, 16, 0, 30]);
    fillStroke(g, '#d0382a', 'rgba(8,12,20,0.6)', 1);
  });
}

function stealth(): Sprite {
  return sprite(170, 120, (g) => {
    poly(g, [0, 50, 82, -18, 80, -30, 46, -20, 30, -36, 14, -22, 0, -38, -14, -22, -30, -36, -46, -20, -80, -30, -82, -18]);
    fillStroke(g, linear(g, -80, -30, 80, 40, [[0, '#56607a'], [0.45, '#232a3b'], [1, '#0a0d15']]), 'rgba(150,180,255,0.6)', 2);
    seam(g, [0, 46, 0, -30], 'rgba(150,180,255,0.3)');
    seam(g, [6, 40, 72, -20], 'rgba(150,180,255,0.25)');
    seam(g, [-6, 40, -72, -20], 'rgba(150,180,255,0.25)');
    mirror(g, [0, -4, 9, 8, 6, 30, 0, 36]);
    fillStroke(g, '#c0293b', 'rgba(0,0,0,0.5)', 1);
    for (const s of [-1, 1]) oval(g, s * 22, -20, 6, 4, '#7fe0ff');
  });
}

function supplyPlane(): Sprite {
  // Painted nose down like the others; the renderer turns it to face its travel.
  return sprite(210, 190, (g) => {
    mirror(g, [0, -4, 96, 2, 98, 18, 0, 26]);
    fillStroke(g, skin(g, 200, '#ffffff', '#c9d6e6', '#6d80a0'));
    mirror(g, [0, -74, 42, -68, 42, -56, 0, -50]);
    fillStroke(g, '#2f6fb5');
    for (const s of [-1, 1]) {
      for (const x of [30, 62]) {
        chamfer(g, s * x - 8, 0, 16, 36, 6);
        fillStroke(g, '#a9bad0');
        disc(g, s * x, 36, 5, '#27313f');
      }
      chamfer(g, s * 84 - 8, 4, 16, 12, 3);
      fillStroke(g, '#2f6fb5', 'rgba(0,0,0,0.3)', 1);
    }
    mirror(g, [0, -80, 14, -62, 22, -20, 22, 44, 14, 68, 0, 76]);
    fillStroke(g, linear(g, -22, 0, 22, 0, [[0, '#ffffff'], [1, '#7c8da8']]));
    canopy(g, 0, 58, 10, 11);
    mirror(g, [0, -46, 14, -40, 14, 6, 0, 12]);
    fillStroke(g, '#2f6fb5', 'rgba(0,0,0,0.3)', 1);
    poly(g, [0, -34, 4, -22, 16, -22, 6, -14, 10, -2, 0, -10, -10, -2, -6, -14, -16, -22, -4, -22]);
    fillStroke(g, '#ffd24a', 'rgba(0,0,0,0.35)', 1);
  });
}

function icon(g: Ctx, kind: PickupKind): void {
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.strokeStyle = '#ffffff';
  g.fillStyle = '#ffffff';
  switch (kind) {
    case 'cannon':
      for (const x of [-9, 0, 9]) {
        const top = x === 0 ? -16 : -10;
        g.fillRect(x - 3, top, 6, 14 - top);
      }
      break;
    case 'rate':
      for (const y of [-9, 2, 13]) {
        g.beginPath();
        g.moveTo(-11, y + 4);
        g.lineTo(0, y - 6);
        g.lineTo(11, y + 4);
        g.stroke();
      }
      break;
    case 'missiles':
      mirror(g, [0, -18, 6, -8, 6, 8, 13, 16, 4, 13, 0, 16]);
      g.fill();
      break;
    case 'shield':
      mirror(g, [0, -17, 15, -11, 12, 7, 0, 18]);
      g.stroke();
      break;
    case 'power':
      poly(g, [3, -19, -11, 3, -2, 3, -5, 19, 11, -5, 2, -5]);
      g.fill();
      break;
    case 'armor':
      for (const y of [-14, -3, 8]) {
        chamfer(g, -14, y, 28, 8, 3);
        g.fill();
        disc(g, 0, y + 4, 2, '#20304a');
        g.fillStyle = '#ffffff';
      }
      break;
    case 'magnet':
      g.lineWidth = 8;
      g.lineCap = 'butt';
      g.beginPath();
      g.moveTo(-10, 15);
      g.lineTo(-10, -3);
      g.arc(0, -3, 10, Math.PI, 0);
      g.lineTo(10, 15);
      g.stroke();
      g.fillStyle = '#ff6a5a';
      g.fillRect(-14, 9, 8, 6);
      g.fillRect(6, 9, 8, 6);
      break;
    case 'drones':
      mirror(g, [0, -6, 17, -13, 13, 3, 0, 14]);
      g.fill();
      disc(g, 0, 0, 4, '#20304a');
      break;
    case 'bombs':
      disc(g, -2, 4, 11, '#ffffff');
      g.beginPath();
      g.moveTo(5, -4);
      g.quadraticCurveTo(10, -16, 16, -12);
      g.stroke();
      break;
    case 'repair':
      g.fillRect(-5, -15, 10, 30);
      g.fillRect(-15, -5, 30, 10);
      break;
    default:
      break;
  }
}

export const PICKUP_TINT: Record<PickupKind, string> = {
  repair: '#e5484d',
  cannon: '#ff7a3c',
  rate: '#ffb02e',
  missiles: '#d94f8c',
  power: '#d9a400',
  armor: '#7f93b3',
  shield: '#35a7ff',
  magnet: '#8a6cff',
  drones: '#2bc4b4',
  bombs: '#7b8494',
};

/** A free-standing upgrade icon on its coloured badge, for HUD and hangar cards. */
export function paintBadge(g: Ctx, kind: PickupKind, x: number, y: number, scale = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  poly(g, [0, -30, 26, -15, 26, 15, 0, 30, -26, 15, -26, -15]);
  fillStroke(g, linear(g, -26, -30, 26, 30, [[0, PICKUP_TINT[kind]], [1, '#10182a']]), '#ffffff', 2.5);
  icon(g, kind);
  g.restore();
}

function pickup(kind: PickupKind): Sprite {
  return sprite(80, 80, (g) => paintBadge(g, kind, 0, 0, 1.15));
}

function zeppelin(): Sprite {
  return sprite(760, 340, (g) => {
    // tail fins at the right end
    for (const s of [-1, 1]) {
      poly(g, [250, s * 40, 372, s * 150, 372, s * 60, 340, s * 14]);
      fillStroke(g, '#63262a', '#14090b', 3);
    }
    oval(g, 0, 0, 350, 124, linear(g, -100, -124, 60, 124, [[0, '#dad2c0'], [0.35, '#a79c8a'], [1, '#3f3932']]));
    g.strokeStyle = '#17130f';
    g.lineWidth = 3;
    g.stroke();
    for (const k of [0.33, 0.66]) {
      g.beginPath();
      g.ellipse(0, 0, 350, 124 * k, 0, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(50,40,30,0.35)';
      g.lineWidth = 2;
      g.stroke();
    }
    for (let x = -270; x <= 270; x += 90) {
      g.beginPath();
      g.ellipse(x, 0, 22, 124 * Math.sqrt(1 - (x / 350) ** 2), 0, -Math.PI / 2, Math.PI / 2);
      g.strokeStyle = 'rgba(50,40,30,0.3)';
      g.stroke();
    }
    g.save();
    g.beginPath();
    g.ellipse(0, 0, 350, 124, 0, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = 'rgba(122,30,34,0.9)';
    g.fillRect(-230, -130, 46, 260);
    g.fillRect(190, -130, 46, 260);
    g.restore();
    chamfer(g, -170, 48, 340, 74, 24);
    fillStroke(g, linear(g, 0, 48, 0, 122, [[0, '#6c655b'], [1, '#26221e']]), '#0f0d0b', 3);
    for (let x = -140; x <= 140; x += 40) disc(g, x, 110, 5, '#ffd36a');
    roundel(g, 0, -48, 34, '#1d1b19', '#c8362c');
    for (const s of [-1, 1]) seam(g, [s * 190, -10, s * 250, -30], '#2a2520', 10);
  });
}

function colossus(): Sprite {
  return sprite(900, 430, (g) => {
    g.translate(0, -10);
    mirror(g, [0, -60, 430, -24, 438, 10, 396, 32, 0, 52]);
    fillStroke(g, linear(g, -430, -60, 430, 60, [[0, '#8b9276'], [0.5, '#5b624a'], [1, '#2b2f22']]), '#10130b', 3);
    mirror(g, [0, -180, 170, -170, 176, -138, 0, -120]);
    fillStroke(g, '#474d39', '#10130b', 3);
    for (const s of [-1, 1]) {
      for (let x = 70; x <= 400; x += 66) seam(g, [s * x, -46 + x * 0.06, s * x, 36 - x * 0.03]);
      roundel(g, s * 300, -4, 28, '#8d1f1f', '#15170f');
      poly(g, [s * 150, -185, s * 180, -196, s * 186, -126, s * 156, -130]);
      fillStroke(g, '#8d1f1f', '#10130b', 2);
    }
    mirror(g, [0, -196, 36, -150, 64, -40, 66, 90, 46, 160, 0, 196]);
    fillStroke(g, linear(g, -66, 0, 66, 0, [[0, '#a5ac8c'], [0.45, '#6c7356'], [1, '#31362a']]), '#10130b', 3);
    for (let y = -120; y <= 130; y += 40) seam(g, [-52, y, 52, y]);
    canopy(g, 0, 156, 24, 20);
    for (const x of [-28, 0, 28]) disc(g, x, 122, 7, '#1a2234');
  });
}

function carrier(): Sprite {
  return sprite(1000, 320, (g) => {
    mirror(g, [0, -130, 380, -104, 470, -36, 478, 20, 420, 92, 120, 128, 0, 134]);
    fillStroke(g, linear(g, 0, -130, 0, 134, [[0, '#66748a'], [0.5, '#3a4558'], [1, '#161c28']]), '#05070c', 4);
    mirror(g, [0, -104, 366, -82, 440, -28, 446, 14, 398, 70, 110, 104, 0, 108]);
    fillStroke(g, '#283246', 'rgba(150,190,255,0.35)', 2);
    g.setLineDash([26, 20]);
    seam(g, [-430, -6, 430, -6], 'rgba(255,214,90,0.8)', 5);
    g.setLineDash([]);
    seam(g, [-360, -66, 360, -66], 'rgba(255,255,255,0.25)', 3);
    seam(g, [-360, 62, 360, 62], 'rgba(255,255,255,0.25)', 3);
    for (let x = -420; x <= 420; x += 30) {
      disc(g, x, -92 + Math.abs(x) * 0.07, 3, '#8fe4ff');
      disc(g, x, 96 - Math.abs(x) * 0.09, 3, '#ff8a6a');
    }
    for (const s of [-1, 1]) {
      for (const x of [190, 340]) {
        chamfer(g, s * x - 30, -146, 60, 52, 14);
        fillStroke(g, linear(g, s * x - 30, 0, s * x + 30, 0, [[0, '#7b879b'], [1, '#222a38']]), '#05070c', 3);
        disc(g, s * x, -138, 16, radial(g, s * x, -138, 0, 16, [[0, '#dff6ff'], [0.5, '#3aa0ff'], [1, '#07142a']]));
      }
    }
    chamfer(g, -110, -74, 220, 160, 40);
    fillStroke(g, linear(g, -110, -74, 110, 86, [[0, '#57647a'], [1, '#1a2130']]), '#05070c', 3);
  });
}

function aceJet(): Sprite {
  return sprite(210, 220, (g) => {
    mirror(g, [0, -20, 100, 26, 102, 48, 54, 34, 30, 52, 0, 40]);
    fillStroke(g, linear(g, -100, -20, 100, 50, [[0, '#e0404c'], [0.5, '#8a1420'], [1, '#2c060c']]), '#130206', 3);
    mirror(g, [0, -62, 50, -96, 52, -76, 16, -40]);
    fillStroke(g, '#3a0a12', '#130206', 2);
    for (const s of [-1, 1]) {
      chamfer(g, s * 22 - 11, -84, 22, 96, 7);
      fillStroke(g, linear(g, s * 22 - 11, 0, s * 22 + 11, 0, [[0, '#c9ced8'], [1, '#383e49']]), '#0a0c10', 2);
      poly(g, [s * 46, 30, s * 62, 52, s * 56, 30]);
      fillStroke(g, '#ffffff', 'rgba(0,0,0,0.4)', 1);
      poly(g, [s * 66, 36, s * 80, 56, s * 76, 38]);
      fillStroke(g, '#ffffff', 'rgba(0,0,0,0.4)', 1);
    }
    mirror(g, [0, -66, 14, -40, 18, 20, 10, 80, 0, 100]);
    fillStroke(g, linear(g, -18, 0, 18, 0, [[0, '#5a5f6c'], [0.5, '#1d2028'], [1, '#08090d']]), '#000000', 2);
    canopy(g, 0, 40, 9, 24);
  });
}

function leviathan(): Sprite {
  return sprite(1100, 400, (g) => {
    mirror(g, [0, -170, 190, -150, 260, -96, 500, -20, 512, 40, 420, 108, 250, 140, 130, 176, 0, 186]);
    fillStroke(g, linear(g, -300, -170, 200, 186, [[0, '#8791a6'], [0.45, '#474f64'], [1, '#141826']]), '#04050a', 4);
    mirror(g, [0, -140, 170, -122, 236, -70, 450, -6, 456, 30, 392, 80, 232, 108, 120, 144, 0, 150]);
    fillStroke(g, '#2a3044', 'rgba(255,190,90,0.45)', 2);
    for (const s of [-1, 1]) {
      poly(g, [s * 150, -150, s * 300, -196, s * 320, -168, s * 226, -96]);
      fillStroke(g, '#5c2a33', '#0a0406', 3);
      for (let x = 70; x <= 430; x += 58) seam(g, [s * x, -110 + x * 0.18, s * x, 120 - x * 0.08]);
      for (let i = 0; i < 9; i++) disc(g, s * (150 + i * 34), 22, 4, '#ffcf6a');
      seam(g, [s * 110, -130, s * 250, -40, s * 440, 20], 'rgba(255,120,60,0.55)', 5);
    }
    poly(g, [0, -90, 130, -30, 140, 80, 70, 150, -70, 150, -140, 80, -130, -30]);
    fillStroke(g, linear(g, -130, -90, 130, 150, [[0, '#6d7690'], [1, '#161a29']]), '#04050a', 3);
  });
}

export class Art {
  /** Unarmed ships, for drones and the title screen. */
  players = [0, 1, 2, 3].map((slot) => playerShip(slot, newLoadout()));
  private fleet = new Map<string, Sprite>();
  enemies: Record<EnemyKind, Sprite> = {
    scout: scout(),
    fighter: fighter(),
    jet: jet(),
    bomber: bomber(),
    blimp: blimp(),
    heli: heli(),
    drone: drone(),
    mine: mine(),
    missile: missile(),
    stealth: stealth(),
    supply: supplyPlane(),
  };
  bosses: Record<Exclude<BossKind, 'aces'>, Sprite> = {
    zeppelin: zeppelin(),
    colossus: colossus(),
    carrier: carrier(),
    leviathan: leviathan(),
  };
  ace = aceJet();
  private pickupCache = new Map<PickupKind, Sprite>();

  /** A pilot's ship wearing its upgrades. Repainted only when the loadout changes. */
  ship(slot: number, l: Loadout): Sprite {
    const key = `${slot}:${UPGRADE_KEYS.map((k) => (k === 'bombs' ? '' : l[k])).join()}`;
    let s = this.fleet.get(key);
    if (!s) {
      s = playerShip(slot, l);
      this.fleet.set(key, s);
      // Keep only the recent few so a long session does not pile up canvases.
      if (this.fleet.size > 16) this.fleet.delete(this.fleet.keys().next().value!);
    }
    return s;
  }

  pickup(kind: PickupKind): Sprite {
    let s = this.pickupCache.get(kind);
    if (!s) {
      s = pickup(kind);
      this.pickupCache.set(kind, s);
    }
    return s;
  }
}
