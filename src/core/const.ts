// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.

/** Shown on the title screen; keep in step with package.json on release. */
export const VERSION = '1.4.0';
export const W = 1920;
export const H = 1080;
export const STEP = 1 / 60;
export const MAX_PLAYERS = 4;

export const PLAYER_PALETTES: readonly (readonly string[])[] = [
  ['#ff4d4d', '#3db4ff', '#ffc233', '#4ddf7a'],
  ['#ff9e2c', '#00c2ff', '#ffe14d', '#b48cff'],
  ['#ff6ad5', '#4dd0e1', '#ffd54f', '#7ce38b'],
  ['#82b1ff', '#ff8a65', '#fff176', '#ba68c8'],
];
export const PLAYER_DARK_PALETTES: readonly (readonly string[])[] = [
  ['#7a1420', '#0c3f73', '#7a4d00', '#0f5c2e'],
  ['#8a4d00', '#00607a', '#8a7300', '#4d2a8a'],
  ['#8a2a6b', '#146b7a', '#8a6d00', '#2a6b3a'],
  ['#2a4d8a', '#8a3d1a', '#8a7d1a', '#5c2a6b'],
];
export let PLAYER_COLORS: readonly string[] = PLAYER_PALETTES[0];
export let paletteVersion = 0;
/** Colour-blind palette index: 0 standard, 1 red-green, 2 red-blind, 3 blue-blind. */
export function setPlayerPalette(idx: number): boolean {
  const i = Math.max(0, Math.min(3, Math.floor(idx)));
  if (PLAYER_PALETTES[i] === PLAYER_COLORS) return i === idx;
  PLAYER_COLORS = PLAYER_PALETTES[i];
  PLAYER_DARK = PLAYER_DARK_PALETTES[i];
  paletteVersion++;
  return true;
}
export let PLAYER_DARK: readonly string[] = PLAYER_DARK_PALETTES[0];
export const PLAYER_NAMES = ['Red', 'Blue', 'Gold', 'Green'] as const;

/** Radius of the part of a ship that can be hit. Kept small so dodging feels fair. */
export const SHIP_HIT_R = 22;
/** Radius within which a ship grabs a pickup. */
export const GRAB_R = 62;
/** Seconds a lifted Piece keeps its ship in play before it leaves the field. */
export const PARK_AFTER = 1.5;
export const BASE_HULL = 3;
/** Aim is a full circle: an arrow may rotate its jet through 360 degrees. */
export const MAX_AIM = Math.PI;
/** Wraps an angle to [-PI, PI], so rotation crosses the seam without snapping. */
export const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
