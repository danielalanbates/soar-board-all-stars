// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Small canvas helpers shared by all of the artwork.

export type Ctx = CanvasRenderingContext2D;

export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D is not available');
  return [c, ctx];
}

/** Closed polygon from a flat x,y list. */
export function poly(g: Ctx, pts: number[]): void {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
}

/** Polygon mirrored about the vertical axis: give only the right-hand half, top to bottom. */
export function mirror(g: Ctx, pts: number[]): void {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  for (let i = pts.length - 2; i >= 0; i -= 2) g.lineTo(-pts[i], pts[i + 1]);
  g.closePath();
}

export function linear(g: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]): CanvasGradient {
  const grad = g.createLinearGradient(x0, y0, x1, y1);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  return grad;
}

export function radial(g: Ctx, x: number, y: number, r0: number, r1: number, stops: [number, string][]): CanvasGradient {
  const grad = g.createRadialGradient(x, y, r0, x, y, r1);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  return grad;
}

export function disc(g: Ctx, x: number, y: number, r: number, fill: string | CanvasGradient): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
}

export function oval(g: Ctx, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
}

export function fillStroke(g: Ctx, fill: string | CanvasGradient, stroke = 'rgba(8,12,20,0.75)', width = 2): void {
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = width;
  g.strokeStyle = stroke;
  g.stroke();
}

export function seam(g: Ctx, pts: number[], color = 'rgba(0,0,0,0.28)', width = 1.5): void {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

/** Rectangle with two cut corners, the house style for panels and buttons. */
export function chamfer(g: Ctx, x: number, y: number, w: number, h: number, c: number): void {
  poly(g, [x + c, y, x + w, y, x + w, y + h - c, x + w - c, y + h, x, y + h, x, y + c]);
}

export let FONT = "'Avenir Next Condensed', 'Roboto Condensed', 'Barlow Condensed', 'Arial Narrow', sans-serif";
export const FONT_DYSLEXIA = "Verdana, Geneva, Tahoma, sans-serif";
export function setFont(f: string): void {
  FONT = f;
}

export function text(
  g: Ctx, s: string, x: number, y: number, size: number, color: string,
  align: CanvasTextAlign = 'center', weight = 700, spacing = 0,
): void {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = color;
  const spaced = g as Ctx & { letterSpacing?: string };
  if (spacing && 'letterSpacing' in spaced) spaced.letterSpacing = `${spacing}px`;
  g.fillText(s, x, y);
  if (spacing && 'letterSpacing' in spaced) spaced.letterSpacing = '0px';
}

/** Text with a dark rim, readable over snow as well as night sky. */
export function outlined(
  g: Ctx, s: string, x: number, y: number, size: number, color: string,
  align: CanvasTextAlign = 'center', weight = 700, spacing = 0,
): void {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  const spaced = g as Ctx & { letterSpacing?: string };
  if (spacing && 'letterSpacing' in spaced) spaced.letterSpacing = `${spacing}px`;
  g.lineJoin = 'round';
  g.lineWidth = Math.max(4, size * 0.2);
  g.strokeStyle = 'rgba(6,10,22,0.85)';
  g.strokeText(s, x, y);
  g.fillStyle = color;
  g.fillText(s, x, y);
  if (spacing && 'letterSpacing' in spaced) spaced.letterSpacing = '0px';
}
