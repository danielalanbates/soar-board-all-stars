// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Progress that carries between levels. Each of the four arrows keeps its own upgrades.
import { MAX_PLAYERS } from './const.ts';
import { LEVELS } from './levels.ts';
import type { Loadout, Participant } from './types.ts';
import { newLoadout, sanitizeLoadout, UPGRADES } from './upgrades.ts';
import type { World } from './world.ts';

export interface Arrow {
  loadout: Loadout;
  score: number;
  /** Glyph id of the Piece that last flew this arrow, when played with Pieces. */
  glyph: number | null;
}

export interface Settings {
  volume: number;
  music: boolean;
  shake: boolean;
}

export interface Campaign {
  version: 1;
  level: number;
  arrows: Arrow[];
  best: number;
  settings: Settings;
}

export function newCampaign(): Campaign {
  return {
    version: 1,
    level: 0,
    arrows: Array.from({ length: MAX_PLAYERS }, () => ({ loadout: newLoadout(), score: 0, glyph: null })),
    best: 0,
    settings: { volume: 0.5, music: true, shake: true },
  };
}

/** Rebuilds a campaign from untrusted stored text. Damaged saves fall back to a new game. */
export function parseCampaign(text: string | null | undefined): Campaign {
  const out = newCampaign();
  if (!text) return out;
  try {
    const raw = JSON.parse(text) as Partial<Campaign>;
    if (!raw || raw.version !== 1) return out;
    if (Number.isFinite(raw.level)) out.level = Math.max(0, Math.min(LEVELS.length - 1, Math.floor(raw.level!)));
    if (Number.isFinite(raw.best) && raw.best! > 0) out.best = raw.best!;
    out.arrows.forEach((arrow, i) => {
      const a = raw.arrows?.[i];
      if (!a) return;
      arrow.loadout = sanitizeLoadout(a.loadout);
      arrow.score = Number.isFinite(a.score) && a.score > 0 ? Math.floor(a.score) : 0;
      arrow.glyph = Number.isFinite(a.glyph) ? a.glyph : null;
    });
    const s = raw.settings;
    if (s) {
      if (typeof s.volume === 'number') out.settings.volume = Math.max(0, Math.min(1, s.volume));
      if (typeof s.shake === 'boolean') out.settings.shake = s.shake;
      if (typeof s.music === 'boolean') out.settings.music = s.music;
    }
  } catch {
    return newCampaign();
  }
  return out;
}

export const serialize = (c: Campaign): string => JSON.stringify(c);

export const participant = (c: Campaign, slot: number): Participant => ({
  slot,
  loadout: c.arrows[slot].loadout,
  score: c.arrows[slot].score,
});

/** Writes what each ship earned back to its arrow. Call after a level, won or lost. */
export function bankProgress(c: Campaign, world: World): void {
  for (const s of world.ships) {
    const arrow = c.arrows[s.slot];
    arrow.loadout = { ...s.loadout };
    arrow.score = s.score;
    c.best = Math.max(c.best, s.score);
  }
  if (world.status === 'cleared') {
    // Every level cleared also restocks one smart bomb.
    for (const s of world.ships) {
      const l = c.arrows[s.slot].loadout;
      l.bombs = Math.min(UPGRADES.bombs.max, l.bombs + 1);
    }
    c.level = Math.min(LEVELS.length - 1, world.levelIndex + 1);
  } else {
    // A retry never leaves a pilot without a bomb.
    for (const s of world.ships) {
      const l = c.arrows[s.slot].loadout;
      l.bombs = Math.max(1, l.bombs);
    }
  }
}

/** Starts again from the first level with fresh arrows, keeping settings and the best score. */
export function restartCampaign(c: Campaign): void {
  const fresh = newCampaign();
  c.level = 0;
  c.arrows = fresh.arrows;
}
