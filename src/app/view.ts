// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// What the application hands to the renderer each frame.
import { H, W } from '../core/const.ts';
import type { Campaign } from '../core/campaign.ts';
import type { UpgradeKey } from '../core/types.ts';
import type { World } from '../core/world.ts';

export type ScreenName = 'title' | 'settings' | 'lobby' | 'intro' | 'play' | 'paused' | 'hangar' | 'failed' | 'victory' | 'test' | 'modes' | 'codex' | 'map';

export interface Widget {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  style: 'button' | 'primary' | 'small' | 'card' | 'pad' | 'ghost' | 'chip';
  sub?: string;
  owner?: number;
  upgrade?: UpgradeKey;
  level?: number;
  selected?: boolean;
  dimmed?: boolean;
}

export interface SeatView {
  slot: number;
  source: string;
  x: number;
  y: number;
  aim: number;
  piece: boolean;
  bomb: boolean;
}

export interface View {
  screen: ScreenName;
  time: number;
  screenTime: number;
  campaign: Campaign;
  world: World | null;
  widgets: Widget[];
  /** Widget id under each keyboard or gamepad cursor. */
  focus: { id: string; slot: number }[];
  /** Hold-to-select progress rings under Pieces. */
  dwell: { x: number; y: number; progress: number }[];
  seats: SeatView[];
  /** Pieces on the glass that have not yet claimed an arrow. */
  joining: { x: number; y: number; progress: number; slot: number }[];
  onBoard: boolean;
  /** Seconds until the hangar auto-launches, while every pilot has picked. */
  hangarCountdown?: number;
  /** A problem the player needs to know about, shown on the title screen. */
  notice?: string;
  /** Piece contacts lost this session, for the debug line. */
  lifts?: number;
  /** Live caption for the current audio cue, when captions are on. */
  caption?: string;
  /** First-launch photosensitivity acknowledgement outstanding. */
  flashWarn?: boolean;
  /** Long session on the title screen: show the gentle reminder. */
  sessionLong?: boolean;
  codexPage?: number;
}

export const PAUSE_RECT = { x: W - 96, y: 18, w: 76, h: 76 };

/** Left-handed seating mirrors the pilot panels to the other side. */
export let hudMirrored = false;
export function setHudMirror(on: boolean): void {
  hudMirrored = on;
}

/** Touch-target scale for the bomb button. */
export let touchScale = 1;
export function setTouchScale(s: number): void {
  touchScale = Math.max(0.75, Math.min(2, s));
}

export const hudRect = (slot: number) => {
  const w = (W - 48) / 4 - 32;
  const base = 24 + slot * ((W - 48) / 4) + 16;
  return { x: hudMirrored ? W - base - w : base, y: H - 100, w, h: 84 };
};

export const bombRect = (slot: number) => {
  const r = hudRect(slot);
  const size = 76 * touchScale;
  return { x: r.x + r.w - size - 6, y: r.y + 4, w: size, h: size };
};
