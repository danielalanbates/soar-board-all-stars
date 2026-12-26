// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.

export const W = 1920;
export const H = 1080;
export const STEP = 1 / 60;
export const MAX_PLAYERS = 4;

export const PLAYER_COLORS = ['#ff4d4d', '#3db4ff', '#ffc233', '#4ddf7a'] as const;
export const PLAYER_DARK = ['#7a1420', '#0c3f73', '#7a4d00', '#0f5c2e'] as const;
export const PLAYER_NAMES = ['Red', 'Blue', 'Gold', 'Green'] as const;

/** Radius of the part of a ship that can be hit. Kept small so dodging feels fair. */
export const SHIP_HIT_R = 22;
/** Radius within which a ship grabs a pickup. */
export const GRAB_R = 62;
/** Seconds a lifted Piece keeps its ship in play before it leaves the field. */
export const PARK_AFTER = 1.5;
export const BASE_HULL = 3;
export const MAX_AIM = 0.8;
