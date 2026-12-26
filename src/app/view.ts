// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// What the application hands to the renderer each frame.
import { H, W } from '../core/const.ts';
import type { Campaign } from '../core/campaign.ts';
import type { UpgradeKey } from '../core/types.ts';
import type { World } from '../core/world.ts';

export type ScreenName = 'title' | 'settings' | 'lobby' | 'intro' | 'play' | 'paused' | 'hangar' | 'failed' | 'victory';

export interface Widget {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  style: 'button' | 'primary' | 'small' | 'card' | 'pad' | 'ghost';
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
  /** A problem the player needs to know about, shown on the title screen. */
  notice?: string;
}

export const PAUSE_RECT = { x: W - 96, y: 18, w: 76, h: 76 };

export const hudRect = (slot: number) => ({ x: 24 + slot * ((W - 48) / 4) + 16, y: H - 100, w: (W - 48) / 4 - 32, h: 84 });

export const bombRect = (slot: number) => {
  const r = hudRect(slot);
  return { x: r.x + r.w - 82, y: r.y + 4, w: 76, h: 76 };
};
