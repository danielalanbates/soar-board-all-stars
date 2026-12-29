// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Progress that carries between levels. Each of the four arrows keeps its own upgrades.
import { MAX_PLAYERS } from './const.ts';
import { MODIFIERS, sanitizeDifficulty } from './difficulty.ts';
import type { Difficulty, ModifierId } from './difficulty.ts';
import { LEVELS } from './levels.ts';
import type { Loadout, Participant } from './types.ts';
import { makeRng } from './rng.ts';
import { applyUpgrade, newLoadout, offerUpgrades, sanitizeLoadout, UPGRADE_KEYS, upgradeCount, UPGRADES } from './upgrades.ts';
import type { World } from './world.ts';

export const AIRFRAMES = ['Interceptor', 'Valkyrie', 'Twin-Boom', 'Starfighter'] as const;
export const LIVERIES = ['Classic', 'Stripes', 'Lightning', 'Tiger', 'Chevrons', 'Ace Star'] as const;
export const CRESTS = ['Afterburner', 'Solar', 'Plasma', 'Emerald', 'Frost', 'Crimson'] as const;
export const MOTTOS = ['Fly Hard', 'Gold Strike', 'Sky Ghost', 'Wild Wind', 'True North', 'Red Comet'] as const;

export interface Arrow {
  loadout: Loadout;
  score: number;
  /** Glyph id of the Piece that last flew this arrow, when played with Pieces. */
  glyph: number | null;
  stats: ArrowStats;
  callsign: string;
  /** Airframe silhouette index (0..3). */
  frame: number;
  /** Wing & fuselage paint pattern index (0..5). */
  livery: number;
  /** Engine flame / contrail / motto index (0..5). */
  crest: number;
  /** This arrow has flown the tutorial. */
  tutorialDone: boolean;
}

export interface Settings {
  volume: number;
  music: boolean;
  /** Screen-shake intensity, 0 to 1. Older saves stored a boolean. */
  shake: number;
  difficulty: Difficulty;
  showFps: boolean;
  showDamage: boolean;
  /** True once the player picks a difficulty themselves (adaptive start before that). */
  difficultyChosen: boolean;
  /** Bomb-gesture window index: 0 quick, 1 standard, 2 generous. */
  bombWindow: number;
  /** Mission modifier for the next launch. */
  modifier: ModifierId;
  /** Fill empty seats with computer pilots. */
  fillBots: boolean;
  /** Let a computer pilot take over a lifted arrow's ship. */
  botTakeover: boolean;
  /** Assist: nudges, auto-bombs and wider grabs for every pilot. */
  assist: boolean;
  /** Soften after repeated failures (opt-out here). */
  autoTune: boolean;
  /** Flip keyboard/pad aim left-right. */
  invertAim: boolean;
  /** Aim sensitivity index into AIM_SENS. */
  aimSensIdx: number;
  /** Touch drag gain index into FINGER_GAINS. */
  fingerIdx: number;
  /** Gamepad deadzone index into PAD_DEADS. */
  padDeadIdx: number;
  /** Calm flashes: dimmer explosions, no crate blinking. */
  reducedFlash: boolean;
  /** Controller and Board rumble. */
  rumble: boolean;
  /** Show the bomb-charge ring under ships. */
  showChargeFx: boolean;
  /** WASD pilot's bomb key. */
  bombKey1: string;
  /** Colour-blind palette index, 0 standard through 3 blue-blind. */
  colourIdx: number;
  /** Captions for major audio cues. */
  captions: boolean;
  captionSizeIdx: number;
  /** Mono downmix (pan flattened) with a balance offset. */
  mono: boolean;
  balanceIdx: number;
  /** Enemy and bullet sprites drawn larger (hitboxes unchanged). */
  bigSprites: boolean;
  /** Ship rounds drawn 25% larger (hitboxes unchanged). */
  bigBullets: boolean;
  /** HUD panels mirrored for left-handed seating. */
  hudLeft: boolean;
  /** Bomb touch target enlarged. */
  bigTouch: boolean;
  /** Board dwell time index into DWELL_TIMES. */
  dwellIdx: number;
  /** Menus without slides/bobs. */
  reduceMotion: boolean;
  /** HUD scale index into HUD_SCALES. */
  hudScaleIdx: number;
  /** Left-click bombs for mouse pilots. */
  leftMouse: boolean;
  /** Quality: 0 auto, 1 high, 2 low. */
  qualityIdx: number;
  /** Gentle session-length reminder on the title screen. */
  sessionReminder: boolean;
  /** Widely-spaced sans font for text-heavy screens. */
  dyslexia: boolean;
}

export interface ArrowStats {
  lifetimeScore: number;
  kills: number;
  missions: number;
  crates: number;
  dmgDealt: number;
  dmgTaken: number;
  maxCombo: number;
  playtimeSec: number;
}

export const freshStats = (): ArrowStats => ({ lifetimeScore: 0, kills: 0, missions: 0, crates: 0, dmgDealt: 0, dmgTaken: 0, maxCombo: 0, playtimeSec: 0 });

export interface BoardEntry {
  name: string;
  value: number;
}

export const PILOT_RANKS = ['Cadet', 'Wingman', 'Pilot', 'Flight Lead', 'Ace', 'Sky Legend'];
export const PILOT_RANK_SCORES = [0, 3000, 12000, 35000, 80000, 180000];
/** Cosmetic pilot rank 0–5 from a pilot's lifetime score. */
export function pilotLevel(lifetimeScore: number): number {
  let lvl = 0;
  for (let i = 0; i < PILOT_RANK_SCORES.length; i++) if (lifetimeScore >= PILOT_RANK_SCORES[i]) lvl = i;
  return lvl;
}

export const CALLSIGNS = [
  'Viper', 'Comet', 'Falcon', 'Blaze', 'Phoenix', 'Nova', 'Merlin', 'Orion',
  'Zephyr', 'Talon', 'Hawk', 'Raven', 'Apex', 'Spark', 'Condor', 'Ember',
  'Kite', 'Wren', 'Osprey', 'Tempest', 'Dart', 'Garnet', 'Lark', 'Heron',
  'Bantam', 'Midge', 'Puffin', 'Sparrow', 'Vireo', 'Albatross', 'Bramble', 'Finch',
];

export const AIM_SENS = [0.6, 0.8, 1, 1.25, 1.5];
export const FINGER_GAINS = [0.8, 1, 1.3, 1.7];
export const PAD_DEADS = [0.1, 0.18, 0.3];
export const BOMB_KEYS1 = ['KeyF', 'KeyG', 'KeyH', 'KeyR'];
export const DWELL_TIMES = [0.6, 0.9, 1.2];
export const HUD_SCALES = [0.8, 1, 1.2];
export const CAPTION_SIZES = [20, 26, 34];
export const BALANCES = [-0.6, -0.3, 0, 0.3, 0.6];

export interface Campaign {
  version: 1;
  level: number;
  arrows: Arrow[];
  best: number;
  settings: Settings;
  /** Consecutive failed attempts at the current mission, for catch-up help. */
  failStreak: number;
  /** Best grade per mission: 0 none, 1 bronze, 2 silver, 3 gold. */
  grades: number[];
  /** A golden scout has been downed: the secret sky is open. */
  secretUnlocked: boolean;
  /** Lifetime records per mission (best squad score). */
  bestByMission: number[];
  /** Local boards: key -> top 10 entries, score descending (time attack stores negative seconds). */
  boards: Record<string, BoardEntry[]>;
  achievements: string[];
  /** Best single-mission hauls, for achievement progress readouts. */
  achStats: { bestCrates: number; bestGraze: number; bestRevives: number; bombKills: number };
  /** Enemy codex: kinds seen, tallies. */
  codex: { seen: string[]; kills: Record<string, number>; deathsBy: Record<string, number> };
  ngPlus: number;
  lastSession: { level: number; score: number } | null;
  weekKey: string;
  weekMissions: number;
  lastPlayDay: string;
  streakDays: number;
  lastSavedAt: number;
  lastDifficulty: string;
  childProfile: boolean;
  tutorialDone: boolean;
  warnedFlash: boolean;
}

export function newCampaign(): Campaign {
  return {
    version: 1,
    level: 0,
    arrows: Array.from({ length: MAX_PLAYERS }, (_, i) => ({
      loadout: newLoadout(), score: 0, glyph: null, stats: freshStats(),
      callsign: CALLSIGNS[i], frame: i % AIRFRAMES.length, livery: i % LIVERIES.length, crest: i % CRESTS.length,
      tutorialDone: false,
    })),
    best: 0,
    settings: {
      volume: 0.5, music: true, shake: 1, difficulty: 'pilot', showFps: false, showDamage: false,
      difficultyChosen: false, bombWindow: 1, modifier: '', fillBots: false, botTakeover: false, assist: false, autoTune: true,
      invertAim: false, aimSensIdx: 2, fingerIdx: 1, padDeadIdx: 1, reducedFlash: false, rumble: true, showChargeFx: true,
      bombKey1: 'KeyF', colourIdx: 0, captions: false, captionSizeIdx: 1, mono: false, balanceIdx: 2, bigSprites: false,
      hudLeft: false, bigTouch: false, dwellIdx: 1, reduceMotion: false, hudScaleIdx: 1, leftMouse: false, qualityIdx: 0, sessionReminder: true, dyslexia: false, bigBullets: false,
    },
    failStreak: 0,
    grades: LEVELS.map(() => 0),
    secretUnlocked: false,
    bestByMission: LEVELS.map(() => 0),
    boards: {},
    achievements: [],
    achStats: { bestCrates: 0, bestGraze: 0, bestRevives: 0, bombKills: 0 },
    codex: { seen: [], kills: {}, deathsBy: {} },
    ngPlus: 0,
    lastSession: null,
    weekKey: '',
    weekMissions: 0,
    lastPlayDay: '',
    streakDays: 0,
    lastSavedAt: 0,
    lastDifficulty: '',
    childProfile: false,
    tutorialDone: false,
    warnedFlash: false,
  };
}

/** Rebuilds a campaign from untrusted stored text. Damaged saves fall back to a new game. */
export function parseCampaign(text: string | null | undefined): Campaign {
  const out = newCampaign();
  if (!text) return out;
  try {
    // Serialized saves carry a checksum line; a mismatch means a partial write.
    let body = text;
    const nl = text.lastIndexOf('\n');
    if (nl > 0 && /^[0-9a-f]{1,8}$/.test(text.slice(nl + 1))) {
      body = text.slice(0, nl);
      if (fnvOf(body) !== text.slice(nl + 1)) return newCampaign();
    }
    const raw = JSON.parse(body) as Partial<Campaign>;
    if (!raw || raw.version !== 1) return out;
    if (Number.isFinite(raw.level)) out.level = Math.max(0, Math.min(LEVELS.length - 1, Math.floor(raw.level!)));
    if (Number.isFinite(raw.best) && raw.best! > 0) out.best = raw.best!;
    out.arrows.forEach((arrow, i) => {
      const a = raw.arrows?.[i] as (typeof arrow & { stats?: Partial<ArrowStats> }) | null | undefined;
      if (!a || typeof a !== 'object') return;
      arrow.loadout = sanitizeLoadout(a.loadout);
      arrow.score = Number.isFinite(a.score) && a.score > 0 ? Math.floor(a.score) : 0;
      arrow.glyph = Number.isFinite(a.glyph) ? a.glyph : null;
      const st = a.stats ?? {};
      const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
      arrow.stats = {
        lifetimeScore: num(st.lifetimeScore),
        kills: num(st.kills), missions: num(st.missions), crates: num(st.crates),
        dmgDealt: num(st.dmgDealt), dmgTaken: num(st.dmgTaken), maxCombo: num(st.maxCombo), playtimeSec: num(st.playtimeSec),
      };
      arrow.callsign = typeof a.callsign === 'string' && CALLSIGNS.includes(a.callsign) ? a.callsign : arrow.callsign;
      arrow.frame = typeof a.frame === 'number' && Number.isFinite(a.frame) ? Math.max(0, Math.min(AIRFRAMES.length - 1, Math.floor(a.frame))) : arrow.frame;
      arrow.livery = typeof a.livery === 'number' && Number.isFinite(a.livery) ? Math.max(0, Math.min(LIVERIES.length - 1, Math.floor(a.livery))) : arrow.livery;
      arrow.crest = typeof a.crest === 'number' && Number.isFinite(a.crest) ? Math.max(0, Math.min(CRESTS.length - 1, Math.floor(a.crest))) : arrow.crest;
      arrow.tutorialDone = a.tutorialDone === true;
    });
    const s = raw.settings;
    if (s) {
      if (typeof s.volume === 'number') out.settings.volume = Math.max(0, Math.min(1, s.volume));
      if (typeof s.shake === 'boolean') out.settings.shake = s.shake ? 1 : 0;
      else if (typeof s.shake === 'number' && Number.isFinite(s.shake)) out.settings.shake = Math.max(0, Math.min(1, s.shake));
      if (typeof s.music === 'boolean') out.settings.music = s.music;
      out.settings.difficulty = sanitizeDifficulty(s.difficulty);
      if (typeof s.showFps === 'boolean') out.settings.showFps = s.showFps;
      if (typeof s.showDamage === 'boolean') out.settings.showDamage = s.showDamage;
      if (typeof s.difficultyChosen === 'boolean') out.settings.difficultyChosen = s.difficultyChosen;
      if (typeof s.bombWindow === 'number') out.settings.bombWindow = Math.max(0, Math.min(2, Math.floor(s.bombWindow)));
      if (typeof s.modifier === 'string' && (MODIFIERS as readonly string[]).includes(s.modifier)) out.settings.modifier = s.modifier as ModifierId;
      if (typeof s.fillBots === 'boolean') out.settings.fillBots = s.fillBots;
      if (typeof s.botTakeover === 'boolean') out.settings.botTakeover = s.botTakeover;
      if (typeof s.assist === 'boolean') out.settings.assist = s.assist;
      if (typeof s.autoTune === 'boolean') out.settings.autoTune = s.autoTune;
      if (typeof s.invertAim === 'boolean') out.settings.invertAim = s.invertAim;
      if (typeof s.reducedFlash === 'boolean') out.settings.reducedFlash = s.reducedFlash;
      if (typeof s.rumble === 'boolean') out.settings.rumble = s.rumble;
      if (typeof s.showChargeFx === 'boolean') out.settings.showChargeFx = s.showChargeFx;
      if (typeof s.aimSensIdx === 'number') out.settings.aimSensIdx = Math.max(0, Math.min(AIM_SENS.length - 1, Math.floor(s.aimSensIdx)));
      if (typeof s.fingerIdx === 'number') out.settings.fingerIdx = Math.max(0, Math.min(FINGER_GAINS.length - 1, Math.floor(s.fingerIdx)));
      if (typeof s.padDeadIdx === 'number') out.settings.padDeadIdx = Math.max(0, Math.min(PAD_DEADS.length - 1, Math.floor(s.padDeadIdx)));
      if (typeof s.bombKey1 === 'string' && BOMB_KEYS1.includes(s.bombKey1)) out.settings.bombKey1 = s.bombKey1;
      const clampIdx = (v: unknown, len: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(len - 1, Math.floor(v))) : undefined);
      const ci = clampIdx(s.colourIdx, 4); if (ci !== undefined) out.settings.colourIdx = ci;
      const csi = clampIdx(s.captionSizeIdx, CAPTION_SIZES.length); if (csi !== undefined) out.settings.captionSizeIdx = csi;
      const bi = clampIdx(s.balanceIdx, BALANCES.length); if (bi !== undefined) out.settings.balanceIdx = bi;
      const di = clampIdx(s.dwellIdx, DWELL_TIMES.length); if (di !== undefined) out.settings.dwellIdx = di;
      const hi = clampIdx(s.hudScaleIdx, HUD_SCALES.length); if (hi !== undefined) out.settings.hudScaleIdx = hi;
      const qi = clampIdx(s.qualityIdx, 3); if (qi !== undefined) out.settings.qualityIdx = qi;
      if (typeof s.captions === 'boolean') out.settings.captions = s.captions;
      if (typeof s.mono === 'boolean') out.settings.mono = s.mono;
      if (typeof s.bigSprites === 'boolean') out.settings.bigSprites = s.bigSprites;
      if (typeof s.bigBullets === 'boolean') out.settings.bigBullets = s.bigBullets;
      if (typeof s.hudLeft === 'boolean') out.settings.hudLeft = s.hudLeft;
      if (typeof s.bigTouch === 'boolean') out.settings.bigTouch = s.bigTouch;
      if (typeof s.reduceMotion === 'boolean') out.settings.reduceMotion = s.reduceMotion;
      if (typeof s.leftMouse === 'boolean') out.settings.leftMouse = s.leftMouse;
      if (typeof s.sessionReminder === 'boolean') out.settings.sessionReminder = s.sessionReminder;
      if (typeof s.dyslexia === 'boolean') out.settings.dyslexia = s.dyslexia;
    }
    if (Number.isFinite(raw.failStreak)) out.failStreak = Math.max(0, Math.min(99, Math.floor(raw.failStreak!)));
    if (Array.isArray(raw.grades)) {
      out.grades = LEVELS.map((_, i) => {
        const g = raw.grades![i];
        return typeof g === 'number' && Number.isFinite(g) ? Math.max(0, Math.min(3, Math.floor(g))) : 0;
      });
    }
    if (typeof raw.secretUnlocked === 'boolean') out.secretUnlocked = raw.secretUnlocked;
    const numArr = (v: unknown, len: number) =>
      (Array.isArray(v) ? Array.from({ length: len }, (_, i) => (typeof v[i] === 'number' && Number.isFinite(v[i]) && v[i] > 0 ? Math.floor(v[i] as number) : 0)) : undefined);
    const bbm = numArr(raw.bestByMission, LEVELS.length);
    if (bbm) out.bestByMission = bbm;
    if (raw.boards && typeof raw.boards === 'object') {
      for (const [key, list] of Object.entries(raw.boards as Record<string, unknown>)) {
        if (!Array.isArray(list) || key.length > 24) continue;
        const entries: BoardEntry[] = [];
        for (const e of list.slice(0, 10) as Record<string, unknown>[]) {
          if (e && typeof e.name === 'string' && typeof e.value === 'number' && Number.isFinite(e.value)) {
            entries.push({ name: e.name.slice(0, 16), value: Math.floor(e.value) });
          }
        }
        if (entries.length) out.boards[key] = entries.sort((a, b) => b.value - a.value).slice(0, 10);
      }
    }
    if (Array.isArray(raw.achievements)) out.achievements = raw.achievements.filter((a): a is string => typeof a === 'string' && ACHIEVEMENT_IDS.has(a));
    if (raw.achStats && typeof raw.achStats === 'object') {
      const a = raw.achStats as Record<string, unknown>;
      const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
      out.achStats = { bestCrates: num(a.bestCrates), bestGraze: num(a.bestGraze), bestRevives: num(a.bestRevives), bombKills: num(a.bombKills) };
    }
    if (raw.codex && typeof raw.codex === 'object') {
      const cx = raw.codex as { seen?: unknown; kills?: Record<string, unknown>; deathsBy?: Record<string, unknown> };
      if (Array.isArray(cx.seen)) out.codex.seen = cx.seen.filter((k): k is string => typeof k === 'string' && k.length <= 16).slice(0, 32);
      const tally = (t: Record<string, unknown> | undefined) => {
        const o: Record<string, number> = {};
        for (const [k, v] of Object.entries(t ?? {})) if (k.length <= 16 && typeof v === 'number' && Number.isFinite(v) && v > 0) o[k] = Math.floor(v);
        return o;
      };
      out.codex.kills = tally(cx.kills);
      out.codex.deathsBy = tally(cx.deathsBy);
    }
    if (Number.isFinite(raw.ngPlus)) out.ngPlus = Math.max(0, Math.min(20, Math.floor(raw.ngPlus!)));
    if (raw.lastSession && typeof raw.lastSession === 'object') {
      const ls = raw.lastSession as { level?: unknown; score?: unknown };
      if (typeof ls.level === 'number' && typeof ls.score === 'number') out.lastSession = { level: Math.max(0, Math.min(LEVELS.length - 1, Math.floor(ls.level))), score: Math.max(0, Math.floor(ls.score)) };
    }
    if (typeof raw.weekKey === 'string') out.weekKey = raw.weekKey.slice(0, 16);
    if (Number.isFinite(raw.weekMissions)) out.weekMissions = Math.max(0, Math.floor(raw.weekMissions!));
    if (typeof raw.lastPlayDay === 'string') out.lastPlayDay = raw.lastPlayDay.slice(0, 16);
    if (Number.isFinite(raw.streakDays)) out.streakDays = Math.max(0, Math.min(3650, Math.floor(raw.streakDays!)));
    if (Number.isFinite(raw.lastSavedAt)) out.lastSavedAt = Math.max(0, Math.floor(raw.lastSavedAt!));
    if (typeof raw.lastDifficulty === 'string') out.lastDifficulty = raw.lastDifficulty.slice(0, 12);
    if (typeof raw.childProfile === 'boolean') out.childProfile = raw.childProfile;
    if (typeof raw.tutorialDone === 'boolean') out.tutorialDone = raw.tutorialDone;
    if (typeof raw.warnedFlash === 'boolean') out.warnedFlash = raw.warnedFlash;
  } catch {
    return newCampaign();
  }
  return out;
}

const fnvOf = (s: string): string => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
};

/** JSON plus a checksum line, so partial writes are detected instead of half-loaded. */
export function serialize(c: Campaign): string {
  const body = JSON.stringify(c);
  return `${body}\n${fnvOf(body)}`;
}

/** Parses the primary save; on damage or checksum mismatch, tries the backup copy. */
export function loadWithBackup(primary: string | null | undefined, backup: string | null | undefined): Campaign {
  const tryParse = (text: string | null | undefined): Campaign | null => {
    if (!text) return null;
    const nl = text.lastIndexOf('\n');
    let body = text;
    if (nl > 0) {
      body = text.slice(0, nl);
      if (fnvOf(body) !== text.slice(nl + 1)) return null;
    }
    // parseCampaign is total (garbage becomes a fresh campaign), so an unparseable
    // primary must fail here or the backup would never get its turn.
    try {
      JSON.parse(body);
    } catch {
      return null;
    }
    return parseCampaign(body);
  };
  return tryParse(primary) ?? tryParse(backup) ?? newCampaign();
}

export const participant = (c: Campaign, slot: number): Participant => ({
  slot,
  loadout: c.arrows[slot].loadout,
  score: c.arrows[slot].score,
  callsign: c.arrows[slot].callsign,
});

/** 0 none, 1 bronze, 2 silver, 3 gold, against the mission par. */
export function gradeFor(levelIndex: number, score: number, deaths: number): number {
  const par = LEVELS[levelIndex]?.parScore ?? 0;
  if (par <= 0) return 0;
  if (score >= par * 1.2 && deaths === 0) return 3;
  if (score >= par) return 2;
  if (score >= par * 0.6) return 1;
  return 0;
}

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  /** Hidden until earned: the codex shows ???. */
  hidden?: boolean;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-flight', name: 'First Flight', desc: 'Clear Mission 1' },
  { id: 'sky-ace', name: 'Sky Ace', desc: 'Clear every mission' },
  { id: 'squad-goals', name: 'Squad Goals', desc: 'Clear a mission with 4 pilots and no deaths' },
  { id: 'lifesaver', name: 'Lifesaver', desc: 'Give 3 revives in one mission' },
  { id: 'scavenger', name: 'Scavenger', desc: 'Collect 15 crates in one mission' },
  { id: 'bombardier', name: 'Bombardier', desc: 'Destroy 20 enemies with one smart bomb' },
  { id: 'untouchable', name: 'Untouchable', desc: 'Graze 25 shots in one mission' },
  { id: 'flawless', name: 'Flawless', desc: 'Clear a mission with no deaths' },
  { id: 'maxed-cannon', name: 'Maxed Cannon', desc: 'Reach Cannon rank X' },
  { id: 'maxed-shield', name: 'Maxed Shield', desc: 'Reach Shield rank X' },
  { id: 'maxed-wingman', name: 'Maxed Wingman', desc: 'Reach Wingman rank X' },
  { id: 'flawless-zeppelin', name: 'Flawless Iron Zeppelin', desc: 'Down the Iron Zeppelin with no deaths' },
  { id: 'flawless-colossus', name: 'Flawless Colossus', desc: 'Down the Colossus with no deaths' },
  { id: 'flawless-carrier', name: 'Flawless Hive Carrier', desc: 'Down the Hive Carrier with no deaths' },
  { id: 'flawless-aces', name: 'Flawless Twin Fangs', desc: 'Down the Twin Fangs with no deaths' },
  { id: 'flawless-leviathan', name: 'Flawless Leviathan', desc: 'Down the Leviathan with no deaths' },
  { id: 'boss-rush', name: 'Boss Rush', desc: 'Clear Boss Rush' },
  { id: 'fully-loaded', name: 'Fully Loaded', desc: 'Reach 25 upgrade ranks on one arrow' },
  { id: 'century', name: 'Century', desc: 'One arrow downs 500 enemies all-time', hidden: true },
  { id: 'gold-hunter', name: 'Golden Scout', desc: 'Down a golden scout', hidden: true },
  { id: 'second-quest', name: 'Second Quest', desc: 'Finish the campaign and fly NG+' },
  { id: 'combo-king', name: 'Combo King', desc: 'Hold a 10-kill combo chain' },
  { id: 'perfect-wave', name: 'Perfect Wave', desc: 'Clear a formation untouched', hidden: true },
];
const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));

/** Grants an achievement outside bankProgress (mode clears). True when newly earned. */
export function grantAchievement(c: Campaign, id: string): boolean {
  if (!ACHIEVEMENT_IDS.has(id) || c.achievements.includes(id)) return false;
  c.achievements.push(id);
  return true;
}

/** Inserts a board entry, keeping the top 10 score-descending. */
export function recordBoard(c: Campaign, key: string, name: string, value: number): void {
  const list = c.boards[key] ?? (c.boards[key] = []);
  list.push({ name: name.slice(0, 16), value: Math.floor(value) });
  list.sort((a, b) => b.value - a.value);
  c.boards[key] = list.slice(0, 10);
}

/** Writes what each ship earned back to its arrow. Call after a level, won or lost. Returns newly unlocked achievements. */
export function bankProgress(c: Campaign, world: World): string[] {
  const unlocks: string[] = [];
  const unlock = (id: string) => {
    if (!c.achievements.includes(id)) {
      c.achievements.push(id);
      unlocks.push(id);
    }
  };
  for (const s of world.ships) {
    const arrow = c.arrows[s.slot];
    if (world.status === 'cleared') {
      arrow.loadout = { ...s.loadout };
    } else {
      // Failed attempts preserve the upgrades each arrow brought in or newly earned.
      for (const k of UPGRADE_KEYS) arrow.loadout[k] = Math.max(arrow.loadout[k], s.loadout[k]);
    }
    arrow.score = s.score;
    c.best = Math.max(c.best, s.score);
    arrow.stats.lifetimeScore += s.score;
    arrow.stats.kills += s.kills;
    arrow.stats.missions += 1;
    arrow.stats.crates += s.cratesTaken;
    arrow.stats.dmgDealt += Math.floor(s.dmgDealt);
    arrow.stats.dmgTaken += s.dmgTaken;
    arrow.stats.maxCombo = Math.max(arrow.stats.maxCombo, s.maxCombo);
    arrow.stats.playtimeSec += Math.floor(world.time);
    for (const [kind, n] of Object.entries(s.kindKills)) {
      if (n) c.codex.kills[kind] = (c.codex.kills[kind] ?? 0) + n;
    }
    for (const cause of s.causes) c.codex.deathsBy[cause] = (c.codex.deathsBy[cause] ?? 0) + 1;
  }
  for (const kind of world.seenKinds) if (!c.codex.seen.includes(kind)) c.codex.seen.push(kind);
  c.achStats.bestCrates = Math.max(c.achStats.bestCrates, ...world.ships.map((s) => s.cratesTaken), 0);
  c.achStats.bestGraze = Math.max(c.achStats.bestGraze, ...world.ships.map((s) => s.grazes), 0);
  c.achStats.bestRevives = Math.max(c.achStats.bestRevives, ...world.ships.map((s) => s.revivesGiven), 0);
  c.achStats.bombKills = Math.max(c.achStats.bombKills, world.bombKillsMax);
  c.lastSession = { level: world.levelIndex, score: Math.max(0, ...world.ships.map((s) => s.score), 0) };
  c.lastDifficulty = world.difficulty;
  const weekKey = (() => {
    const d = new Date();
    const day = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - day);
    return d.toISOString().slice(0, 10);
  })();
  if (c.weekKey !== weekKey) {
    c.weekKey = weekKey;
    c.weekMissions = 0;
  }
  c.weekMissions += 1;
  if (world.status === 'cleared' && !c.childProfile) {
    const top = world.ships.reduce((a, s) => (s.score > a.score ? s : a), world.ships[0]);
    if (top) recordBoard(c, `m${world.levelIndex}`, c.arrows[top.slot]?.callsign ?? 'Pilot', world.ships.reduce((n, s) => n + s.score, 0));
    c.bestByMission[world.levelIndex] = Math.max(c.bestByMission[world.levelIndex] ?? 0, world.ships.reduce((n, s) => n + s.score, 0));
  }
  if (world.status === 'cleared') {
    // Every level cleared also restocks one smart bomb.
    for (const s of world.ships) {
      const l = c.arrows[s.slot].loadout;
      const flawless = world.ships.every((s) => s.deaths === 0);
      l.bombs = Math.min(UPGRADES.bombs.max, l.bombs + (flawless ? 2 : 1));
    }
    c.level = Math.min(LEVELS.length - 1, world.levelIndex + 1);
    c.failStreak = 0;
    const totalScore = world.ships.reduce((n, s) => n + s.score, 0);
    const totalDeaths = world.ships.reduce((n, s) => n + s.deaths, 0);
    const grade = gradeFor(world.levelIndex, totalScore, totalDeaths);
    c.grades[world.levelIndex] = Math.max(c.grades[world.levelIndex] ?? 0, grade);
    if (world.goldenKilled) c.secretUnlocked = true;
    // Sharp shooting pays: a squad landing most of its rounds earns a bonus rank.
    const shots = world.ships.reduce((n, s) => n + s.shotsFired, 0);
    const hits = world.ships.reduce((n, s) => n + s.hitsLanded, 0);
    if (shots > 0 && hits / shots > 0.5 && world.ships.length > 0) {
      let lowest = world.ships[0].slot;
      for (const s of world.ships) {
        if (upgradeCount(c.arrows[s.slot].loadout) < upgradeCount(c.arrows[lowest].loadout)) lowest = s.slot;
      }
      const offer = offerUpgrades(c.arrows[lowest].loadout, makeRng(Date.now() % 1000003));
      if (offer[0]) applyUpgrade(c.arrows[lowest].loadout, offer[0]);
      c.arrows[lowest].loadout.bombs = Math.min(UPGRADES.bombs.max, c.arrows[lowest].loadout.bombs);
    }
    // Achievements read the banked state.
    if (world.levelIndex === 0) unlock('first-flight');
    if (c.grades.every((g) => g > 0)) unlock('sky-ace');
    if (world.ships.length >= 4 && totalDeaths === 0) unlock('squad-goals');
    if (totalDeaths === 0) {
      unlock('flawless');
      unlock(`flawless-${LEVELS[world.levelIndex].boss}`);
    }
    if (c.achStats.bestRevives >= 3) unlock('lifesaver');
    if (c.achStats.bestCrates >= 15) unlock('scavenger');
    if (c.achStats.bombKills >= 20) unlock('bombardier');
    if (c.achStats.bestGraze >= 25) unlock('untouchable');
    if (world.goldenKilled) unlock('gold-hunter');
    if (world.perfects > 0) unlock('perfect-wave');
    for (const s of world.ships) {
      const l = c.arrows[s.slot].loadout;
      if (l.cannon >= UPGRADES.cannon.max) unlock('maxed-cannon');
      if (l.shield >= UPGRADES.shield.max) unlock('maxed-shield');
      if (l.drones >= UPGRADES.drones.max) unlock('maxed-wingman');
      if (upgradeCount(l) >= 25) unlock('fully-loaded');
      if (s.maxCombo >= 10) unlock('combo-king');
      if (c.arrows[s.slot].stats.kills >= 500) unlock('century');
    }
    if (c.ngPlus > 0) unlock('second-quest');
  } else {
    c.failStreak = Math.min(99, (c.failStreak ?? 0) + 1);
    // A retry never leaves a pilot without a bomb.
    for (const s of world.ships) {
      const l = c.arrows[s.slot].loadout;
      l.bombs = Math.max(1, l.bombs);
    }
  }
  return unlocks;
}

/** Starts again from the first level with fresh arrows, keeping settings and the best score. */
export function restartCampaign(c: Campaign): void {
  const fresh = newCampaign();
  c.level = 0;
  c.arrows = fresh.arrows;
}
