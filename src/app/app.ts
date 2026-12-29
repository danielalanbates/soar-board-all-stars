// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Screen flow: title, hangar pads, missions, upgrades and back again.
import { MAX_PLAYERS, STEP, W } from '../core/const.ts';
import { botInput } from '../core/bot.ts';
import { bankProgress, newCampaign, participant, restartCampaign, serialize } from '../core/campaign.ts';
import type { Campaign } from '../core/campaign.ts';
import { MODIFIER_LABELS, MODIFIERS, nextDifficulty } from '../core/difficulty.ts';
import { LEVELS } from '../core/levels.ts';
import { makeRng } from '../core/rng.ts';
import type { PilotInput, UpgradeKey } from '../core/types.ts';
import { ACHIEVEMENTS, AIM_SENS, AIRFRAMES, BALANCES, BOMB_KEYS1, CALLSIGNS, CAPTION_SIZES, CRESTS, DWELL_TIMES, FINGER_GAINS, LIVERIES, MOTTOS, PAD_DEADS, grantAchievement, loadWithBackup, recordBoard } from '../core/campaign.ts';
import { dailySeed, generateEndlessWaves, generateRandomWaves } from '../core/levels.ts';
import type { LevelDef } from '../core/types.ts';
import type { Difficulty } from '../core/difficulty.ts';
import { setPlayerPalette } from '../core/const.ts';
import { setHudMirror, setTouchScale } from './view.ts';
import { applyUpgrade, offerUpgrades, upgradeCount, UPGRADES } from '../core/upgrades.ts';
import { World } from '../core/world.ts';
import type { Audio } from '../audio/audio.ts';
import type { TrackName } from '../audio/music.ts';
import { PIECE_GRACE } from '../input/manager.ts';
import { pulse as boardPulse } from '../input/rumble.ts';
import type { InputManager, Nav, Seat } from '../input/manager.ts';
import type { Platform, PlatformPauseResult } from '../input/platform.ts';
import type { Renderer } from '../render/renderer.ts';
import { bombRect, PAUSE_RECT } from './view.ts';
import type { ScreenName, View, Widget } from './view.ts';

const PAD_DWELL = 0.35;
const DROP_IN = 0.8;
const INTRO = 3.4;
const HANGAR_COUNTDOWN = 3;
const DIFFICULTY_SUB: Record<string, string> = {
  cadet: 'Gentler guns, weaker bosses, more reserves',
  pilot: 'The designed flight',
  ace: 'Faster guns, stronger bosses, pays 1.5x score',
};

const inside = (x: number, y: number, r: { x: number; y: number; w: number; h: number }) =>
  x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export class App {
  screen: ScreenName = 'title';
  world: World | null = null;
  campaign: Campaign = newCampaign();
  private time = 0;
  private screenTime = 0;
  private acc = 0;
  private widgets: Widget[] = [];
  private focus = new Map<string, { id: string; slot: number }>();
  private dwell = new Map<number, { id: string; t: number; fired: boolean; miss: number }>();
  private fresh = true;
  private offers = new Map<number, UpgradeKey[]>();
  private picks = new Map<number, UpgradeKey>();
  private allPicked = 0;
  private endTimer = 0;
  /** Hit-stop and slow-motion feel timers, in real seconds. */
  private freezeT = 0;
  private slowT = 0;
  private slowScale = 1;
  private lifted = new Map<number, number>();
  private joining = new Map<number, number>();
  private joiningMiss = new Map<number, number>();
  /** Computer pilots for the preview mode. */
  private bots = 0;
  /** The player's campaign, set aside while the preview runs. */
  private own: Campaign | null = null;
  /** True until arrows are seen again after the console took the screen away. */
  private returning = false;

  private input: InputManager;
  private renderer: Renderer;
  private audio: Audio;
  private platform: Platform | null;
  private persist: (text: string) => void;

  constructor(input: InputManager, renderer: Renderer, audio: Audio, platform: Platform | null, persist: (text: string) => void) {
    this.input = input;
    this.renderer = renderer;
    this.audio = audio;
    this.platform = platform;
    this.persist = persist;
  }

  setCampaign(c: Campaign): void {
    this.campaign = c;
    this.audio.setVolume(c.settings.volume);
    this.audio.setMusic(c.settings.music);
    this.audio.setMono?.(c.settings.mono);
    this.audio.setBalance?.(BALANCES[c.settings.balanceIdx] ?? 0);
    this.platform?.setPauseMenu(c.settings.volume);
    setPlayerPalette(c.settings.colourIdx);
    setHudMirror(c.settings.hudLeft);
    setTouchScale(c.settings.bigTouch ? 1.5 : 1);
    if (!c.warnedFlash) this.flashWarn = true;
    // Returning after two weeks: offer the short Flight School refresher once.
    if (c.tutorialDone && c.lastPlayDay) {
      const gapDays = Math.floor((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(c.lastPlayDay)) / 86400000);
      if (gapDays >= 14) this.noticeMsg = 'Welcome back! Flight School in Modes is a 20-second refresher.';
    }
  }

  setCrashNotice(msg: string): void {
    this.crashMsg = msg;
  }

  private save(): void {
    if (this.bots) return;
    const c = this.campaign;
    c.lastSavedAt = Date.now();
    const today = new Date().toISOString().slice(0, 10);
    if (c.lastPlayDay !== today) {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      c.streakDays = c.lastPlayDay === yesterday ? Math.min(3650, c.streakDays + 1) : 1;
      c.lastPlayDay = today;
    }
    this.persist(serialize(c));
  }

  private settingsPage: 'main' | 'controls' | 'comfort' = 'main';
  private resumeT = 0;
  private muteWasDown = false;
  private mutedVolume = 0.5;
  private mode = '';
  private modeT = 0;
  private worldShieldMode = false;
  private zenMode = false;
  private rushIndex = 0;
  private tutStep = 0;
  private tutStartX = 0;
  private tutFlags = { pickup: false, bomb: false };
  private codexPage = 0;
  private codexReturn = 'title';
  private settingsReturn = 'title';
  private noticeMsg = ''; 
  private captionText = '';
  private captionUntil = 0;
  private idlePlayT = 0;
  private crashMsg = '';
  private prevBackup: string | null = null;
  private presetIdx = -1;
  private flashWarn = false;
  private dwellTime = 0.9;

  private go(screen: ScreenName): void {
    this.screen = screen;
    if (screen === 'settings') this.settingsPage = 'main';
    this.screenTime = 0;
    this.fresh = true;
    this.focus.clear();
    this.dwell.clear();
    this.joining.clear();
  }

  // ------------------------------------------------------------ widgets

  private layout(): Widget[] {
    const c = this.campaign;
    const button = (id: string, label: string, y: number, style: Widget['style'] = 'button', sub?: string, w = 520, x = W / 2, h?: number): Widget =>
      ({ id, label, sub, style, x: x - w / 2, y, w, h: h ?? (sub ? 96 : 80) });

    switch (this.screen) {
      case 'title': {
        const started = c.level > 0 || c.arrows.some((a) => a.score > 0);
        const list: Widget[] = started
          ? [
              button('continue', 'Continue', 596, 'primary', `Mission ${c.level + 1}: ${LEVELS[c.level].name}`, 520, W / 2, 72),
              button('new', 'New Campaign', 682, 'button', undefined, 520, W / 2, 64),
              button('modes', 'Modes', 758, 'button', undefined, 520, W / 2, 64),
              button('map', 'Campaign Map', 834, 'button', undefined, 520, W / 2, 64),
              button('codex', 'Codex', 910, 'button', undefined, 520, W / 2, 64),
              button('settings', 'Settings', 986, 'button', undefined, 520, W / 2, 64),
            ]
          : [
              button('continue', 'Take Off', 596, 'primary', undefined, 520, W / 2, 72),
              button('modes', 'Modes', 682, 'button', undefined, 520, W / 2, 64),
              button('codex', 'Codex', 758, 'button', undefined, 520, W / 2, 64),
              button('settings', 'Settings', 834, 'button', undefined, 520, W / 2, 64),
              button('test', 'Input Test', 910, 'button', undefined, 520, W / 2, 64),
            ];
        if (this.platform) list.push({ id: 'quit', label: 'Exit', style: 'small', x: 40, y: 40, w: 180, h: 70 });
        if (this.prevBackup) list.push({ id: 'restoreprev', label: 'Restore Previous Save', style: 'small', x: W - 340, y: 40, w: 300, h: 70 });
        if (this.flashWarn) list.push({ id: 'flashok', label: 'Got it', style: 'small', x: 40, y: 124, w: 180, h: 70 });
        return list;
      }
      case 'modes': {
        const pair = (id: string, label: string, sub: string, y: number, left: boolean): Widget =>
          button(id, label, y, 'button', sub, 430, left ? W / 2 - 225 : W / 2 + 225, 76);
        return [
          { id: 'back', label: 'Back', style: 'small', x: 40, y: 40, w: 180, h: 70 },
          pair('mode-tutorial', 'Flight School', 'Learn the ropes · 1 pilot', 250, true),
          pair('mode-endless', 'Endless Patrol', 'How long can you last? · 1-4 pilots', 250, false),
          pair('mode-daily', 'Daily Patrol', 'Same seed for everyone · 1-4', 344, true),
          pair('mode-random', 'Random Patrol', 'Fresh seed every flight · 1-4', 344, false),
          pair('mode-bossrush', 'Boss Rush', 'All five, back to back · 1-4', 438, true),
          pair('mode-timeattack', 'Time Attack', 'Fastest clear of this mission · 1-4', 438, false),
          pair('mode-scoreattack', 'Score Attack', '3 minutes, maximum points · 1-4', 532, true),
          pair('mode-gauntlet', 'Gauntlet', 'All 5 missions, no hangar · 1-4', 532, false),
          pair('mode-ironman', 'Ironman', 'Gauntlet, reserves carry over · 1-4', 626, true),
          pair('mode-training', 'Training Range', 'Invulnerable target practice · 1-4', 626, false),
          pair('mode-zen', 'Zen Flight', 'Nothing shoots back · 1-4', 720, true),
          pair('mode-ngplus', 'Second Quest', c.ngPlus > 0 ? `Loop ${c.ngPlus}: tougher skies` : 'Finish the campaign first', 720, false),
          pair('mode-onehull', 'One Hull', 'Modifier: a single hull · 1-4', 814, true),
          pair('mode-noupgrades', 'No Upgrades', 'Modifier: crates pay score · 1-4', 814, false),
          pair('mode-glasscannon', 'Glass Cannon', 'Modifier: double damage · 1-4', 908, true),
          pair('mode-tester', 'Input Test', 'Every pilot, live', 908, false),
          pair('mode-pacifist', 'Pacifist Patrol', 'No guns: grazes and crates score · 1-4', 992, true),
          pair('mode-demo', 'Watch Demo', 'Bots fly the mission', 992, false),
        ];
      }
      case 'codex':
        return [
          { id: 'back', label: 'Back', style: 'small', x: 40, y: 40, w: 180, h: 70 },
          button('codex-prev', 'Prev', 980, 'button', undefined, 240, W / 2 - 140, 64),
          button('codex-next', 'Next', 980, 'button', undefined, 240, W / 2 + 140, 64),
        ];
      case 'map': {
        const list: Widget[] = [{ id: 'back', label: 'Back', style: 'small', x: 40, y: 40, w: 180, h: 70 }];
        const gradeNames = ['', 'Bronze', 'Silver', 'Gold'];
        LEVELS.forEach((lvl, i) => {
          const y = 270 + i * 118;
          const g = c.grades[i] ?? 0;
          list.push(button(`map${i}`, `${i + 1}. ${lvl.name}`, y, 'button', `${gradeNames[g] || 'Unflown'} · Best ${c.bestByMission[i] || 0} · Par ${lvl.parScore ?? 0}`, 560, W / 2 - 150, 84));
          list.push(button(`mapb${i}`, 'Boss', y, 'button', undefined, 180, W / 2 + 380, 84));
        });
        return list;
      }
      case 'settings': {
        const backBtn: Widget = { id: 'back', label: 'Back', style: 'small', x: 40, y: 40, w: 180, h: 70 };
        if (this.settingsPage === 'comfort') {
          const col = (cx: number) => (id: string, label: string, row: number) => button(id, label, 470 + row * 84, 'button', undefined, 440, cx, 72);
          const C1 = col(300);
          const C2 = col(960);
          const C3 = col(1620);
          return [
            C1('colour', `Colours: ${['Standard', 'Red-Green', 'Red-Blind', 'Blue-Blind'][c.settings.colourIdx]}`, 0),
            C1('captions', `Captions: ${c.settings.captions ? 'On' : 'Off'}`, 1),
            C1('capsize', `Caption Size: ${CAPTION_SIZES[c.settings.captionSizeIdx]}`, 2),
            C1('mono', `Mono Audio: ${c.settings.mono ? 'On' : 'Off'}`, 3),
            C1('balance', `Balance: ${BALANCES[c.settings.balanceIdx] < 0 ? 'Left' : BALANCES[c.settings.balanceIdx] > 0 ? 'Right' : 'Centre'}`, 4),
            C1('dyslexia', `Dyslexia Font: ${c.settings.dyslexia ? 'On' : 'Off'}`, 5),
            C2('bigsprites', `Big Sprites: ${c.settings.bigSprites ? 'On' : 'Off'}`, 0),
            C2('hudleft', `HUD Left: ${c.settings.hudLeft ? 'On' : 'Off'}`, 1),
            C2('bigtouch', `Big Touch: ${c.settings.bigTouch ? 'On' : 'Off'}`, 2),
            C2('motion', `Reduce Motion: ${c.settings.reduceMotion ? 'On' : 'Off'}`, 3),
            C2('hudscale', `HUD Size: ${[0.8, 1, 1.2][c.settings.hudScaleIdx]}x`, 4),
            C2('chargefx', `Charge Ring: ${c.settings.showChargeFx ? 'On' : 'Off'}`, 5),
            C2('calmfx', `Calm FX: ${c.settings.reducedFlash ? 'On' : 'Off'}`, 6),
            C3('leftmouse', `Left-Hand Mouse: ${c.settings.leftMouse ? 'On' : 'Off'}`, 0),
            C3('dwellcycle', `Dwell Time: ${DWELL_TIMES[c.settings.dwellIdx]}s`, 1),
            C3('qualitycycle', `Quality: ${['Auto', 'High', 'Low'][c.settings.qualityIdx]}`, 2),
            C3('sessionrem', `Break Reminders: ${c.settings.sessionReminder ? 'On' : 'Off'}`, 3),
            C3('preset', `Preset: ${['Motor', 'Low Vision', 'Hearing', 'Motion'][this.presetIdx]}`, 4),
            C3('bigbullets', `Big Bullets: ${c.settings.bigBullets ? 'On' : 'Off'}`, 6),
            C3('setcomfort', 'Controls', 5),
            backBtn,
          ];
        }
        if (this.settingsPage === 'controls') {
          return [
            button('invert', `Invert Aim: ${c.settings.invertAim ? 'On' : 'Off'}`, 470, 'button', undefined, 520, W / 2, 58),
            button('sens', `Aim Speed: ${AIM_SENS[c.settings.aimSensIdx]}x`, 536, 'button', undefined, 520, W / 2, 58),
            button('finger', `Touch Drag: ${FINGER_GAINS[c.settings.fingerIdx]}x`, 602, 'button', undefined, 520, W / 2, 58),
            button('paddead', `Pad Deadzone: ${PAD_DEADS[c.settings.padDeadIdx]}`, 668, 'button', undefined, 520, W / 2, 58),
            button('bombwin', `Bomb Gesture: ${['Quick', 'Standard', 'Generous'][c.settings.bombWindow]}`, 734, 'button', undefined, 520, W / 2, 58),
            button('bombkey', `WASD Bomb Key: ${c.settings.bombKey1.replace('Key', '')}`, 800, 'button', undefined, 520, W / 2, 58),
            button('rumbleset', `Rumble: ${c.settings.rumble ? 'On' : 'Off'}`, 866, 'button', undefined, 330, W / 2 - 170, 58),
            button('fs', 'Fullscreen', 866, 'button', undefined, 330, W / 2 + 170, 58),
            button('setcomfort', 'Comfort Settings', 932, 'button', undefined, 330, W / 2 - 170, 58),
            button('setpage', 'Main Settings', 932, 'primary', undefined, 330, W / 2 + 170, 58),
            backBtn,
          ];
        }
        return [
          button('vol-', 'Quieter', 470, 'button', undefined, 330, W / 2 - 170, 58),
          button('vol+', 'Louder', 470, 'button', undefined, 330, W / 2 + 170, 58),
          button('music', `Music: ${c.settings.music ? 'On' : 'Off'}`, 536, 'button', undefined, 520, W / 2, 58),
          button('shake', `Screen Shake: ${Math.round(c.settings.shake * 100)}%`, 602, 'button', undefined, 520, W / 2, 58),
          button('difficulty', `Difficulty: ${c.settings.difficulty[0].toUpperCase()}${c.settings.difficulty.slice(1)}`, 668, 'button', DIFFICULTY_SUB[c.settings.difficulty], 520, W / 2, 58),
          button('modifier', `Mission: ${MODIFIER_LABELS[c.settings.modifier]}`, 734, 'button', undefined, 520, W / 2, 58),
          button('fps', `FPS: ${c.settings.showFps ? 'On' : 'Off'}`, 800, 'button', undefined, 330, W / 2 - 170, 58),
          button('dmgnum', `Damage: ${c.settings.showDamage ? 'On' : 'Off'}`, 800, 'button', undefined, 330, W / 2 + 170, 58),
          button('fillbots', `Fill Bots: ${c.settings.fillBots ? 'On' : 'Off'}`, 866, 'button', undefined, 330, W / 2 - 170, 58),
          button('takeover', `Takeover: ${c.settings.botTakeover ? 'On' : 'Off'}`, 866, 'button', undefined, 330, W / 2 + 170, 58),
          button('assist', `Assist: ${c.settings.assist ? 'On' : 'Off'}`, 932, 'button', undefined, 330, W / 2 - 170, 58),
          button('autotune', `Adapt: ${c.settings.autoTune ? 'On' : 'Off'}`, 932, 'button', undefined, 330, W / 2 + 170, 58),
          button('setpage', 'Controls', 998, 'primary', undefined, 520, W / 2, 58),
          backBtn,
        ];
      }
      case 'test':
        return [{ id: 'back', label: 'Back', style: 'small', x: 40, y: 40, w: 180, h: 70 }];
      case 'lobby': {
        const list: Widget[] = [];
        for (let slot = 0; slot < MAX_PLAYERS; slot++) {
          const seat = this.input.seats.get(slot);
          const names = { piece: 'ARROW READY', touch: 'TOUCH PILOT', mouse: 'MOUSE PILOT', keys1: 'WASD PILOT', keys2: 'ARROW KEYS', pad: 'GAMEPAD' };
          const cx = (W / 4) * slot + W / 8;
          list.push({
            id: `pad:${slot}`, label: String(slot + 1), sub: seat ? names[seat.source] : 'OPEN', style: 'pad',
            owner: slot, selected: !!seat, x: cx - 135, y: 335, w: 270, h: 270,
          });
          if (seat) {
            const arrow = c.arrows[slot];
            list.push({ id: `cust-name:${slot}`, label: `Callsign: ${arrow.callsign}`, style: 'chip', owner: slot, x: cx - 165, y: 660, w: 330, h: 42 });
            list.push({ id: `cust-frame:${slot}`, label: `Jet: ${AIRFRAMES[arrow.frame] ?? 'Interceptor'}`, style: 'chip', owner: slot, x: cx - 165, y: 710, w: 160, h: 42 });
            list.push({ id: `cust-livery:${slot}`, label: `Paint: ${LIVERIES[arrow.livery] ?? 'Classic'}`, style: 'chip', owner: slot, x: cx + 5, y: 710, w: 160, h: 42 });
            list.push({ id: `cust-crest:${slot}`, label: `${CRESTS[arrow.crest] ?? 'Afterburner'} · "${MOTTOS[arrow.crest] ?? 'Fly Hard'}"`, style: 'chip', owner: slot, x: cx - 165, y: 760, w: 330, h: 42 });
          }
        }
        list.push({ ...button('launch', 'Launch', 858, 'primary', undefined, 520, W / 2, 74), dimmed: this.input.seats.size === 0 });
        list.push({ id: 'back', label: 'Back', style: 'small', x: 40, y: 40, w: 180, h: 70 });
        return list;
      }
      case 'paused': {
        const list = [
          button('resume', 'Resume', 400, 'primary'),
          button('retry', 'Restart Mission', 502),
          button('codex', 'Codex', 588, 'button', undefined, 330, W / 2 - 170, 70),
          button('savebtn', 'Save', 588, 'button', undefined, 330, W / 2 + 170, 70),
          button('musicpause', `Music: ${c.settings.music ? 'On' : 'Off'}`, 672, 'button', undefined, 330, W / 2 - 170, 70),
          button('retry-boss', 'Retry from Boss', 672, 'button', undefined, 330, W / 2 + 170, 70),
          button('settings', 'Controls', 770, 'button', undefined, 330, W / 2 - 170, 70),
          button('title', 'Main Menu', 770, 'button', undefined, 330, W / 2 + 170, 70),
        ];
        if (c.settings.difficulty !== 'cadet') return list.filter((w) => w.id !== 'retry-boss');
        return list;
      }
      case 'failed': {
        const list = [button('retry', 'Try Again', 430, 'primary')];
        let y = 540;
        if (c.settings.difficulty === 'cadet') list.push(button('retry-boss', 'Retry from Boss', y++ * 0 + (y += 110) - 110));
        list.push(button('watch', 'Watch the Bots', y));
        y += 110;
        if (c.settings.difficulty === 'cadet' && (c.failStreak ?? 0) >= 3) list.push(button('skip', 'Skip Mission', y));
        else y -= 110;
        list.push(button('title', 'Main Menu', y + 110));
        return list;
      }
      case 'victory':
        return [button('title', 'Main Menu', 850, 'primary')];
      case 'hangar': {
        const ships = this.world?.ships ?? [];
        const list: Widget[] = [];
        const col = W / Math.max(1, ships.length);
        const cw = Math.min(520, col - 36);
        ships.forEach((s, i) => {
          const picked = this.picks.get(s.slot);
          const loadout = c.arrows[s.slot].loadout;
          (this.offers.get(s.slot) ?? []).forEach((key, k) => {
            list.push({
              id: `card:${s.slot}:${key}`, label: UPGRADES[key].name, sub: UPGRADES[key].blurb, style: 'card', owner: s.slot,
              upgrade: key, level: picked === key ? loadout[key] - 1 : loadout[key], selected: picked === key,
              dimmed: !!picked && picked !== key, x: col * (i + 0.5) - cw / 2, y: 355 + k * 180, w: cw, h: 158,
            });
          });
        });
        list.push(button('next', 'Next Mission', 930, 'primary'));
        return list;
      }
      default:
        return [];
    }
  }

  // ------------------------------------------------------------ actions

  private activate(id: string, byMouse = false): void {
    const c = this.campaign;
    if (/^mapb\d$/.test(id)) {
      this.mode = 'practice';
      this.launch(true, { level: Number(id.slice(4)) });
      return;
    }
    if (/^map\d$/.test(id)) {
      this.campaign.level = Number(id.slice(3));
      this.launch();
      return;
    }
    if (id.startsWith('card:')) {
      const [, slotText, key] = id.split(':');
      this.pick(Number(slotText), key as UpgradeKey);
      return;
    }
    if (id.startsWith('pad:')) {
      const slot = Number(id.slice(4));
      if (this.input.seats.has(slot)) {
        this.input.leave(slot);
        this.audio.play('padLeave');
      } else {
        // The mouse flies one ship, so clicking another open pad moves its pilot there.
        const old = byMouse ? this.input.seatFor('mouse') : undefined;
        if (old) this.input.leave(old.slot);
        this.input.join(slot, byMouse ? 'mouse' : 'touch');
        this.audio.play('join');
      }
      return;
    }
    if (id.startsWith('cust-')) {
      const [kind, slotText] = id.split(':');
      const slot = Number(slotText);
      const arrow = c.arrows[slot];
      if (!arrow) return;
      if (kind === 'cust-name') {
        const idx = CALLSIGNS.indexOf(arrow.callsign);
        arrow.callsign = CALLSIGNS[(idx + 1) % CALLSIGNS.length];
      } else if (kind === 'cust-frame') {
        arrow.frame = (arrow.frame + 1) % AIRFRAMES.length;
      } else if (kind === 'cust-livery') {
        arrow.livery = (arrow.livery + 1) % LIVERIES.length;
      } else if (kind === 'cust-crest') {
        arrow.crest = (arrow.crest + 1) % CRESTS.length;
      }
      this.audio.play('customize', (W / 4) * slot + W / 8);
      this.save();
      return;
    }
    if (id === 'launch' && this.input.seats.size === 0) return;
    this.audio.play('tick');
    switch (id) {
      case 'continue':
        this.input.reset();
        this.go('lobby');
        break;
      case 'new':
        this.prevBackup = serialize(c);
        restartCampaign(c);
        this.save();
        this.input.reset();
        this.go('lobby');
        break;
      case 'settings':
        this.settingsReturn = this.screen;
        this.go('settings');
        break;
      case 'back':
        this.input.reset();
        if (this.screen === 'codex') this.go(this.codexReturn === 'paused' ? 'paused' : 'title');
        else if (this.screen === 'settings') this.go(this.settingsReturn === 'paused' ? 'paused' : 'title');
        else if (this.screen === 'modes' || this.screen === 'map') this.go('title');
        else this.go('title');
        break;
      case 'modes':
        this.go('modes');
        break;
      case 'map':
        this.go('map');
        break;
      case 'codex':
        this.codexReturn = this.screen;
        this.codexPage = 0;
        this.go('codex');
        this.mode = this.mode; // pause keeps its world; mode untouched
        break;
      case 'codex-next':
        this.codexPage = (this.codexPage + 1) % 6;
        break;
      case 'codex-prev':
        this.codexPage = (this.codexPage + 5) % 6;
        break;
      case 'flashok':
        c.warnedFlash = true;
        c.settings.reducedFlash = true;
        this.flashWarn = false;
        this.save();
        break;
      case 'restoreprev':
        if (this.prevBackup) {
          this.setCampaign(loadWithBackup(this.prevBackup, null));
          this.prevBackup = null;
          this.save();
        }
        break;
      case 'savebtn':
        this.save();
        this.audio.play('tick');
        break;
      case 'musicpause':
        c.settings.music = !c.settings.music;
        this.audio.setMusic(c.settings.music);
        this.save();
        break;
      case 'preset': {
        const presets: ((s: typeof c.settings) => void)[] = [
          (s) => { s.assist = true; s.bombWindow = 2; s.padDeadIdx = 2; },
          (s) => { s.captions = true; s.bigSprites = true; },
          (s) => { s.mono = true; s.captions = true; },
          (s) => { s.reducedFlash = true; s.reduceMotion = true; s.shake = 0; },
        ];
        this.presetIdx = (this.presetIdx + 1) % presets.length;
        presets[this.presetIdx](c.settings);
        this.save();
        break;
      }
      case 'vol-':
      case 'vol+':
        c.settings.volume = Math.max(0, Math.min(1, Math.round((c.settings.volume + (id === 'vol+' ? 0.1 : -0.1)) * 10) / 10));
        this.audio.setVolume(c.settings.volume);
        this.platform?.setPauseMenu(c.settings.volume);
        this.audio.play('hit');
        this.save();
        break;
      case 'music':
        c.settings.music = !c.settings.music;
        this.audio.setMusic(c.settings.music);
        this.save();
        break;
      case 'shake':
        c.settings.shake = c.settings.shake >= 1 ? 0.5 : c.settings.shake > 0 ? 0 : 1;
        this.save();
        break;
      case 'dmgnum':
        c.settings.showDamage = !c.settings.showDamage;
        this.save();
        break;
      case 'difficulty':
        c.settings.difficulty = nextDifficulty(c.settings.difficulty);
        c.settings.difficultyChosen = true;
        this.save();
        break;
      case 'modifier': {
        const idx = MODIFIERS.indexOf(c.settings.modifier);
        c.settings.modifier = MODIFIERS[(idx + 1) % MODIFIERS.length];
        this.save();
        break;
      }
      case 'fillbots':
        c.settings.fillBots = !c.settings.fillBots;
        this.save();
        break;
      case 'takeover':
        c.settings.botTakeover = !c.settings.botTakeover;
        this.save();
        break;
      case 'assist':
        c.settings.assist = !c.settings.assist;
        this.save();
        break;
      case 'autotune':
        c.settings.autoTune = !c.settings.autoTune;
        this.save();
        break;
      case 'bombwin':
        c.settings.bombWindow = (c.settings.bombWindow + 1) % 3;
        this.save();
        break;
      case 'retry-boss':
        this.bots = 0;
        this.launch(true);
        this.audio.resume();
        break;
      case 'watch':
        this.demo(Math.max(1, this.world?.ships.length ?? 1), this.world?.levelIndex ?? this.campaign.level);
        break;
      case 'skip': {
        this.campaign.failStreak = 0;
        this.bots = 0;
        if (this.campaign.level >= LEVELS.length - 1) {
          this.campaign.level = 0;
          this.save();
          this.go('victory');
        } else {
          this.campaign.level += 1;
          this.save();
          this.launch();
        }
        break;
      }
      case 'fps':
        c.settings.showFps = !c.settings.showFps;
        this.save();
        break;
      case 'quit':
        this.platform?.quit();
        break;
      case 'launch':
        this.launch();
        break;
      case 'resume':
        this.go('play');
        this.resumeT = 3;
        this.audio.resume();
        break;
      case 'test':
        this.go('test');
        break;
      case 'mode-tester':
        this.go('test');
        break;
      case 'mode-tutorial':
      case 'mode-endless':
      case 'mode-daily':
      case 'mode-random':
      case 'mode-bossrush':
      case 'mode-timeattack':
      case 'mode-scoreattack':
      case 'mode-gauntlet':
      case 'mode-ironman':
      case 'mode-training':
      case 'mode-zen':
      case 'mode-ngplus':
      case 'mode-onehull':
      case 'mode-noupgrades':
      case 'mode-glasscannon':
      case 'mode-pacifist':
        this.launchMode(id.slice(5));
        break;
      case 'mode-demo':
        this.demo(2, this.campaign.level);
        break;
      case 'setpage':
        this.settingsPage = this.settingsPage === 'main' ? 'controls' : 'main';
        break;
      case 'setcomfort':
        this.settingsPage = this.settingsPage === 'comfort' ? 'controls' : 'comfort';
        break;
      case 'colour':
        c.settings.colourIdx = (c.settings.colourIdx + 1) % 4;
        setPlayerPalette(c.settings.colourIdx);
        this.save();
        break;
      case 'captions':
        c.settings.captions = !c.settings.captions;
        this.save();
        break;
      case 'capsize':
        c.settings.captionSizeIdx = (c.settings.captionSizeIdx + 1) % CAPTION_SIZES.length;
        this.save();
        break;
      case 'mono':
        c.settings.mono = !c.settings.mono;
        this.audio.setMono?.(c.settings.mono);
        this.save();
        break;
      case 'balance':
        c.settings.balanceIdx = (c.settings.balanceIdx + 1) % BALANCES.length;
        this.audio.setBalance?.(BALANCES[c.settings.balanceIdx]);
        this.save();
        break;
      case 'bigsprites':
        c.settings.bigSprites = !c.settings.bigSprites;
        break;
      case 'bigbullets':
        c.settings.bigBullets = !c.settings.bigBullets;
        this.save();
        break;
      case 'hudleft':
        c.settings.hudLeft = !c.settings.hudLeft;
        setHudMirror(c.settings.hudLeft);
        this.save();
        break;
      case 'bigtouch':
        c.settings.bigTouch = !c.settings.bigTouch;
        setTouchScale(c.settings.bigTouch ? 1.5 : 1);
        this.save();
        break;
      case 'dwellcycle':
        c.settings.dwellIdx = (c.settings.dwellIdx + 1) % DWELL_TIMES.length;
        this.save();
        break;
      case 'motion':
        c.settings.reduceMotion = !c.settings.reduceMotion;
        this.save();
        break;
      case 'hudscale':
        c.settings.hudScaleIdx = (c.settings.hudScaleIdx + 1) % 3;
        this.save();
        break;
      case 'leftmouse':
        c.settings.leftMouse = !c.settings.leftMouse;
        this.input.mouseSwap = c.settings.leftMouse;
        this.save();
        break;
      case 'qualitycycle':
        c.settings.qualityIdx = (c.settings.qualityIdx + 1) % 3;
        this.save();
        break;
      case 'sessionrem':
        c.settings.sessionReminder = !c.settings.sessionReminder;
        this.save();
        break;
      case 'dyslexia':
        c.settings.dyslexia = !c.settings.dyslexia;
        this.save();
        break;
      case 'fs': {
        this.platform?.fullscreen?.();
        const doc = (globalThis as { document?: Document }).document;
        try {
          if (doc && !doc.fullscreenElement) void doc.documentElement.requestFullscreen?.();
          else void doc?.exitFullscreen?.();
        } catch {
          // Fullscreen is a garnish; refusing costs nothing.
        }
        break;
      }
      case 'invert':
        c.settings.invertAim = !c.settings.invertAim;
        this.save();
        break;
      case 'sens':
        c.settings.aimSensIdx = (c.settings.aimSensIdx + 1) % AIM_SENS.length;
        this.save();
        break;
      case 'finger':
        c.settings.fingerIdx = (c.settings.fingerIdx + 1) % FINGER_GAINS.length;
        this.save();
        break;
      case 'paddead':
        c.settings.padDeadIdx = (c.settings.padDeadIdx + 1) % PAD_DEADS.length;
        this.save();
        break;
      case 'calmfx':
        c.settings.reducedFlash = !c.settings.reducedFlash;
        this.save();
        break;
      case 'rumbleset':
        c.settings.rumble = !c.settings.rumble;
        this.save();
        break;
      case 'chargefx':
        c.settings.showChargeFx = !c.settings.showChargeFx;
        this.save();
        break;
      case 'bombkey': {
        const idx = BOMB_KEYS1.indexOf(c.settings.bombKey1);
        c.settings.bombKey1 = BOMB_KEYS1[(idx + 1) % BOMB_KEYS1.length];
        this.save();
        break;
      }
      case 'retry':
        this.launch();
        this.audio.resume();
        break;
      case 'title':
        this.mode = '';
        this.worldShieldMode = false;
        this.zenMode = false;
        if (this.own) {
          this.campaign = this.own;
          this.own = null;
          this.bots = 0;
        }
        this.world = null;
        this.input.reset();
        this.renderer.fx.clear();
        this.audio.resume();
        this.go('title');
        break;
      case 'next':
        for (const s of this.world?.ships ?? []) {
          const first = this.offers.get(s.slot)?.[0];
          if (!this.picks.has(s.slot) && first) this.pick(s.slot, first);
        }
        this.launch();
        break;
    }
  }

  private pick(slot: number, key: UpgradeKey): void {
    if (this.picks.has(slot)) return;
    if (!applyUpgrade(this.campaign.arrows[slot].loadout, key)) return;
    this.picks.set(slot, key);
    this.audio.play('hangarPick', (W / Math.max(1, this.world?.ships.length ?? 1)) * (slot + 0.5));
    this.save();
  }

  private launch(fromBoss = false, opts: { level?: number; levelOverride?: LevelDef; modifier?: string; difficulty?: Difficulty; seed?: number; invuln?: boolean; zen?: boolean } = {}): void {
    const settings = this.campaign.settings;
    let slots = [...this.input.seats.keys()].sort();
    if (!slots.length) return;
    for (const seat of this.input.seats.values()) {
      if (seat.source === 'piece') this.campaign.arrows[seat.slot].glyph = seat.glyph;
    }
    // Fill-bots: empty seats still fly, driven by the computer.
    if (settings.fillBots) slots = [0, 1, 2, 3];
    // First flights start on Cadet whatever the stored setting says.
    const baseDifficulty = opts.difficulty ?? (settings.difficultyChosen || this.campaign.level >= 2 ? settings.difficulty : 'cadet');
    const difficulty = this.campaign.childProfile ? 'cadet' : baseDifficulty;
    this.world = new World(
      opts.level ?? this.campaign.level,
      slots.map((s) => participant(this.campaign, s)),
      opts.seed ?? (Date.now() % 100000) + 1,
      difficulty,
      opts.modifier ?? settings.modifier,
      opts.levelOverride,
    );
    this.world.ngPlus = this.mode === 'ngplus' ? Math.max(1, this.campaign.ngPlus) : this.campaign.ngPlus;
    if (opts.invuln || opts.zen) this.worldShieldMode = true;
    if (opts.zen) this.zenMode = true;
    const world = this.world;
    // Repeated failures soften the sky a little, unless the squad opted out.
    let pace = world.diffSpec.firePace;
    const firstFlight = world.levelIndex === 0 && this.campaign.arrows.every((a) => upgradeCount(a.loadout) === 0);
    if (firstFlight) pace *= 1.15;
    if (settings.autoTune && this.campaign.failStreak >= 2) pace *= 1.1;
    if (pace !== world.diffSpec.firePace) {
      (world as unknown as { diffSpec: typeof world.diffSpec }).diffSpec = { ...world.diffSpec, firePace: pace };
    }
    if (settings.autoTune && this.campaign.failStreak >= 2) {
      world.reserves += Math.min(2, this.campaign.failStreak);
      world.killFeed = { text: 'The squad adapts — extra reserves', until: 6 };
    }
    // NG+ deepens the sky: tougher bosses, quicker guns.
    if (world.ngPlus > 0 && !this.mode) {
      const spec = world.diffSpec;
      (world as unknown as { diffSpec: typeof spec }).diffSpec = {
        ...spec,
        bossHp: spec.bossHp * (1 + 0.15 * world.ngPlus),
        firePace: spec.firePace * (1 - 0.04 * world.ngPlus),
      };
    }
    if (fromBoss) world.skipToBoss();
    // Keyboard, gamepad and finger ships start on their launch marks.
    for (const seat of this.input.seats.values()) {
      const ship = this.world.ship(seat.slot)!;
      if (seat.source !== 'piece' && seat.source !== 'mouse') {
        seat.x = ship.x;
        seat.y = ship.y;
      }
      seat.bomb = false;
    }
    this.renderer.fx.clear();
    this.freezeT = 0;
    this.slowT = 0;
    this.lifted.clear();
    this.endTimer = 0;
    this.acc = 0;
    this.go('intro');
    this.audio.play('supply', W / 2, 0.5);
    this.audio.cue(LEVELS[this.world.levelIndex].theme);
    this.audio.cue('boss');
  }

  private finishMode(): void {
    const world = this.world!;
    const cleared = world.status === 'cleared';
    if (this.mode === 'gauntlet' || this.mode === 'ironman') {
      const rushUnlocks = bankProgress(this.campaign, world);
      this.save();
      if (cleared && world.levelIndex < LEVELS.length - 1) {
        const carry = this.mode === 'ironman' ? world.reserves : -1;
        this.launch(false, { level: world.levelIndex + 1 });
        if (carry >= 0) this.world!.reserves = carry;
        this.modeT = 0;
        this.go('play');
      } else {
        this.mode = '';
        this.go(cleared ? 'victory' : 'failed');
      }
      if (rushUnlocks.length && this.world) {
        const names = rushUnlocks.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.name ?? id);
        this.world.killFeed = { text: `Achievement: ${names[0]}${names.length > 1 ? ` +${names.length - 1} more` : ''}`, until: this.world.time + 4 };
      }
      return;
    }
    const unlocks = bankProgress(this.campaign, world);
    if (this.mode === 'bossrush' && cleared && world.levelIndex === LEVELS.length - 1 && grantAchievement(this.campaign, 'boss-rush')) unlocks.push('boss-rush');
    if (cleared && !this.campaign.childProfile) {
      const top = world.ships.reduce((a, s) => (s.score > a.score ? s : a), world.ships[0]);
      const name = top ? this.campaign.arrows[top.slot].callsign : 'Pilot';
      if (this.mode === 'timeattack') recordBoard(this.campaign, `ta-m${world.levelIndex}`, name, -Math.round(world.time));
      else if (this.mode) recordBoard(this.campaign, this.mode, name, world.ships.reduce((n, s) => n + s.score, 0));
    }
    if (unlocks.length) {
      this.audio.play('achievement', W / 2, 0.75);
      const names = unlocks.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.name ?? id);
      world.killFeed = { text: `Achievement: ${names[0]}${names.length > 1 ? ` +${names.length - 1} more` : ''}`, until: world.time + 4 };
    }
    this.save();
    this.mode = '';
    this.go(cleared ? 'victory' : 'failed');
  }

  /** Launches a named mode (see the Modes screen). Extra-life modes keep their own boards. */
  private launchMode(mode: string, seedOverride?: number): void {
    this.mode = mode;
    this.modeT = 0;
    this.worldShieldMode = false;
    this.zenMode = false;
    const seed = seedOverride ?? (Date.now() % 100000) + 1;
    const themed = (name: string, theme: LevelDef['theme'], boss: LevelDef['boss'], waves: LevelDef['waves']): LevelDef => ({ name, subtitle: '', theme, boss, waves });
    switch (mode) {
      case 'endless':
        this.launch(false, { level: 0, levelOverride: themed('Endless Patrol', 'coast', 'zeppelin', generateEndlessWaves(seed)), seed });
        break;
      case 'daily': {
        const ds = dailySeed();
        const theme = LEVELS[ds % 5].theme;
        const boss = LEVELS[ds % 5].boss;
        this.launch(false, { level: ds % 5, levelOverride: themed(`Daily Patrol`, theme, boss, generateRandomWaves(ds, 90)), seed: ds });
        if (this.world) this.world.killFeed = { text: `Daily seed ${ds}`, until: 6 };
        break;
      }
      case 'random':
        this.launch(false, { level: 0, levelOverride: themed('Random Patrol', 'city', 'carrier', generateRandomWaves(seed, 120)), seed });
        if (this.world) this.world.killFeed = { text: `Patrol seed ${seed}`, until: 6 };
        break;
      case 'scoreattack':
        this.launch(false, { level: 0, levelOverride: themed('Score Attack', 'canyon', 'colossus', generateEndlessWaves(seed, 190)), seed });
        break;
      case 'pacifist':
        this.launch(false, { level: 0, modifier: 'pacifist', levelOverride: themed('Pacifist Patrol', 'coast', 'zeppelin', generateEndlessWaves(seed, 190)), seed });
        break;
      case 'bossrush':
        this.rushIndex = 0;
        this.launch(true, { level: 0 });
        break;
      case 'training':
        this.launch(false, {
          level: 0, invuln: true,
          levelOverride: themed('Training Range', 'coast', 'zeppelin', [
            { at: 2, type: 'stream', kind: 'scout', count: 5, gap: 0.5, from: 'left' },
            { at: 9, type: 'supply' },
            { at: 14, type: 'formation', kind: 'fighter', cols: 4, rows: 1, y: 180 },
            { at: 24, type: 'supply' },
          ]),
          seed,
        });
        break;
      case 'zen':
        this.launch(false, { level: 0, zen: true, seed });
        break;
      case 'tutorial':
        if (!this.input.seats.size) this.input.join(0, 'touch');
        this.tutStep = 0;
        this.tutFlags = { pickup: false, bomb: false };
        this.tutStartX = 0;
        this.launch(false, {
          level: 0,
          levelOverride: themed('Flight School', 'coast', 'zeppelin', [
            { at: 3, type: 'stream', kind: 'scout', count: 4, gap: 0.6, from: 'left' },
            { at: 10, type: 'supply' },
            { at: 18, type: 'stream', kind: 'fighter', count: 3, gap: 0.8, from: 'top' },
          ]),
          seed: 7,
        });
        this.tutStartX = this.world?.ships[0]?.x ?? 0;
        this.go('play');
        break;
      case 'onehull':
      case 'noupgrades':
      case 'glasscannon':
        this.launch(false, { modifier: mode });
        break;
      default:
        this.launch();
    }
    if (this.world && mode !== 'tutorial') this.go('intro');
  }

  private checkTutorial(): void {
    const world = this.world;
    if (!world || this.mode !== 'tutorial') return;
    const ship = world.ships[0];
    if (!ship) return;
    const STEPS = [
      'Fly! Drag, WASD, arrows, stick or arrow piece.',
      'Your guns fire on their own — line up a target.',
      'Fly through a crate to upgrade.',
      'Drop a smart bomb: tap your bomb pad, or lift and reset your arrow.',
      'Boss ahead — break the engines, then the guns.',
    ];
    let step = this.tutStep;
    if (step === 0 && Math.abs(ship.x - this.tutStartX) > 240) step = 1;
    if (step === 1 && ship.kills > 0) step = 2;
    if (step === 2 && this.tutFlags.pickup) step = 3;
    if (step === 3 && this.tutFlags.bomb) step = 4;
    if (step === 4 && (world.bossWarning > 0 || world.boss)) {
      this.mode = '';
      this.campaign.tutorialDone = true;
      if (this.campaign.arrows[ship.slot]) this.campaign.arrows[ship.slot].tutorialDone = true;
      this.save();
      this.go('title');
      return;
    }
    this.tutStep = step;
    world.killFeed = { text: STEPS[step], until: world.time + 1 };
  }

  private finishMission(): void {
    if (this.mode) {
      this.finishMode();
      return;
    }
    const world = this.world!;
    const unlocks = bankProgress(this.campaign, world);
    if (unlocks.length) {
      this.audio.play('achievement', W / 2, 0.8);
      const names = unlocks.map((id) => ACHIEVEMENTS.find((a) => a.id === id)?.name ?? id);
      world.killFeed = { text: `Achievement: ${names[0]}${names.length > 1 ? ` +${names.length - 1} more` : ''}`, until: world.time + 4 };
    }
    if (world.status === 'cleared' && world.levelIndex === LEVELS.length - 1) this.campaign.ngPlus = Math.min(20, (this.campaign.ngPlus ?? 0) + 1);
    if (world.status === 'failed') {
      this.save();
      this.go('failed');
      return;
    }
    if (world.levelIndex === LEVELS.length - 1) {
      // The campaign starts over, and the arrows keep everything they earned.
      this.campaign.level = 0;
      this.save();
      this.go('victory');
      return;
    }
    this.picks.clear();
    this.offers.clear();
    const rng = makeRng(Date.now() % 1000003);
    // A clear won without spending a smart bomb earns a fourth choice.
    const offerCount = world.bombsUsed === 0 ? 4 : 3;
    for (const s of world.ships) this.offers.set(s.slot, offerUpgrades(this.campaign.arrows[s.slot].loadout, rng, offerCount));
    this.allPicked = 0;
    this.save();
    this.go('hangar');
  }

  pause(): void {
    if (this.screen !== 'play' && this.screen !== 'intro') return;
    this.go('paused');
    this.audio.suspend();
  }

  /** The console's own menu is taking over. */
  systemPause(): void {
    this.pause();
    this.returning = true;
    this.audio.suspend();
  }

  systemResume(): void {
    this.audio.resume();
  }

  pauseResult(r: PlatformPauseResult): void {
    if (r.volume !== undefined) {
      this.campaign.settings.volume = r.volume;
      this.audio.setVolume(r.volume);
      this.platform?.setPauseMenu(r.volume);
      this.save();
    }
    if (r.action === 'resume' && this.screen === 'paused') this.activate('resume');
    else if (r.action === 'custom_button' && r.button === 'restart' && this.world) this.activate('retry');
    else if (r.action === 'quit' || r.action === 'save_and_quit') {
      this.save();
      this.platform?.quit();
    }
  }

  // ------------------------------------------------------------ input

  private nav(n: Nav): void {
    const source = n.device === 'pad' ? 'pad' : n.device;
    const seat: Seat | undefined = this.input.seatFor(source, n.padIndex);
    const joinHere = (): boolean => {
      const slot = this.input.freeSlot();
      if (seat || slot === null) return false;
      const joined = this.input.join(slot, source, { padIndex: n.padIndex });
      this.world?.addShip(participant(this.campaign, slot));
      const ship = this.world?.ship(slot);
      if (ship) {
        joined.x = ship.x;
        joined.y = ship.y;
      }
      this.audio.play('join');
      return true;
    };

    if (this.screen === 'play' || this.screen === 'intro') {
      if (n.type === 'back' || n.type === 'pause') this.pause();
      else if (n.type === 'ok') {
        if (!joinHere() && seat) this.input.queueBomb(seat.slot);
      }
      return;
    }
    if (this.screen === 'paused' && n.type === 'pause') {
      this.activate('resume');
      return;
    }
    if (this.screen === 'lobby') {
      const device = n.device === 'pad' ? `pad${n.padIndex}` : n.device;
      const focused = this.focus.get(device);
      if (n.type === 'ok') {
        if (!joinHere() && seat) {
          if (focused && focused.id.startsWith('cust-')) this.activate(focused.id);
          else this.activate('launch');
        }
      } else if (n.type === 'back') {
        if (seat) {
          this.input.leave(seat.slot);
          this.focus.delete(device);
          this.audio.play('padLeave');
        } else this.activate('back');
      } else if (seat) {
        const own = this.widgets.filter((w) => w.id.startsWith(`cust-`) && w.owner === seat.slot);
        const list = [...own, ...this.widgets.filter((w) => w.id === 'launch')];
        if (list.length) {
          const at = list.findIndex((w) => w.id === focused?.id);
          const step = n.type === 'down' || n.type === 'right' ? 1 : -1;
          const next = at < 0 ? 0 : (at + step + list.length) % list.length;
          this.focus.set(device, { id: list[next].id, slot: seat.slot });
          this.audio.play('tick', W / 2, 0.6);
        }
      }
      return;
    }

    const device = n.device === 'pad' ? `pad${n.padIndex}` : n.device;
    // On the upgrade screen each device moves only inside its own pilot's column.
    let list = this.widgets;
    if (this.screen === 'hangar') {
      const own = seat && !this.picks.has(seat.slot) ? this.widgets.filter((w) => w.owner === seat.slot) : [];
      list = own.length ? own : this.widgets.filter((w) => w.id === 'next');
    }
    if (n.type === 'back') {
      if (this.screen === 'paused') this.activate('resume');
      else if (this.screen === 'settings') this.activate('back');
      return;
    }
    if (!list.length || n.type === 'pause') return;
    const at = list.findIndex((w) => w.id === this.focus.get(device)?.id);
    const slot = seat?.slot ?? 0;
    if (n.type === 'ok') {
      this.activate(list[Math.max(0, at)].id);
      return;
    }
    const step = n.type === 'down' || n.type === 'right' ? 1 : -1;
    const next = at < 0 ? 0 : (at + step + list.length) % list.length;
    this.focus.set(device, { id: list[next].id, slot });
    this.audio.play('tick', W / 2, 0.6);
  }

  private widgetAt(x: number, y: number): Widget | undefined {
    return this.widgets.find((w) => inside(x, y, w));
  }

  private taps(): void {
    for (const tap of this.input.takeTaps()) {
      this.audio.unlock();
      if (this.screen === 'play' || this.screen === 'intro') {
        if (inside(tap.x, tap.y, PAUSE_RECT)) this.pause();
        else for (const slot of this.input.seats.keys()) if (inside(tap.x, tap.y, bombRect(slot))) this.input.queueBomb(slot);
        continue;
      }
      const w = this.widgetAt(tap.x, tap.y);
      if (w) {
        this.activate(w.id, tap.mouse);
        this.widgets = this.layout();
      }
    }
  }

  /** Holding a Piece over a control presses it, as long as it was moved there on purpose. */
  private dwellPieces(dt: number): void {
    if (this.screen === 'play' || this.screen === 'intro') return;
    // A Piece that blinks out of tracking for a moment pauses its dwell instead of losing it.
    for (const [id, d] of [...this.dwell]) {
      if (this.input.pieces.has(id)) d.miss = 0;
      else if ((d.miss += dt) > PIECE_GRACE) this.dwell.delete(id);
    }
    for (const p of this.input.pieces.values()) {
      const w = this.widgetAt(p.x, p.y);
      if (!w) {
        this.dwell.delete(p.id);
        continue;
      }
      let d = this.dwell.get(p.id);
      if (!d || d.id !== w.id) {
        // Pieces already resting on a control when a screen opens, or comes back, do not count.
        d = { id: w.id, t: 0, fired: (this.fresh || this.returning) && w.style !== 'pad', miss: 0 };
        this.dwell.set(p.id, d);
      }
      d.t += dt;
      if (w.style === 'pad') {
        this.sitOnPad(p.id, Number(w.id.slice(4)), d.t);
      } else if (!d.fired && d.t >= this.dwellTime) {
        const seat = this.input.claimed(p.id);
        if ((w.style === 'card' || w.id.startsWith('cust-')) && seat && seat.slot !== w.owner) continue;
        d.fired = true;
        this.activate(w.id);
        return;
      }
    }
    this.fresh = false;
    if (this.input.pieces.size) this.returning = false;
  }

  private sitOnPad(contactId: number, slot: number, held: number): void {
    if (this.screen !== 'lobby' || held < PAD_DWELL) return;
    const piece = this.input.pieces.get(contactId)!;
    const mine = this.input.claimed(contactId);
    if (mine?.slot === slot || this.input.seats.has(slot)) return;
    if (mine) this.input.leave(mine.slot);
    this.input.joinPiece(slot, piece);
    this.audio.play('join', piece.x);
  }

  /** In the lobby a removed arrow gives up its pad. */
  private reapLobby(dt: number): void {
    for (const seat of [...this.input.seats.values()]) {
      if (seat.source !== 'piece') continue;
      if (this.input.present(seat)) this.lifted.delete(seat.slot);
      else {
        const t = (this.lifted.get(seat.slot) ?? 0) + dt;
        this.lifted.set(seat.slot, t);
        if (t > 1.5) {
          this.input.leave(seat.slot);
          this.lifted.delete(seat.slot);
        }
      }
    }
  }

  /** A new arrow set down mid-mission joins after a short hold. */
  private dropIn(dt: number): void {
    const world = this.world!;
    // A flicker while an arrow is being set down pauses its joining instead of cancelling it.
    for (const id of [...this.joining.keys()]) {
      if (this.input.claimed(id)) {
        this.joining.delete(id);
        this.joiningMiss.delete(id);
      } else if (!this.input.pieces.has(id) && (this.joiningMiss.get(id) ?? 0) + dt > PIECE_GRACE) {
        this.joining.delete(id);
        this.joiningMiss.delete(id);
      }
    }
    // Keyboards, pads and fingers join the instant they act; only Pieces wait out the hold.
    for (let slot = 0; slot < MAX_PLAYERS; slot++) {
      if (world.ship(slot) || !this.input.claimedSlot(slot)) continue;
      const src = this.input.sourceOf(slot);
      if (src === undefined || src === 'piece') continue;
      if (this.input.read(slot)?.present) {
        const joined = world.addShip(participant(this.campaign, slot));
        joined.invuln = 3;
        joined.warp = 1.3;
        this.audio.play('join', joined.x);
      }
    }
    // input.update has already given a returning arrow its seat back, so whatever is unclaimed is new.
    for (const p of this.input.pieces.values()) {
      if (this.input.claimed(p.id)) continue;
      // A duplicate/shadow contact of an already-seated arrow is not a new pilot.
      if (this.input.seatByGlyph(p.glyph)) continue;
      this.joiningMiss.delete(p.id);
      const slot = this.input.freeSlot(p.glyph, this.campaign.arrows.map((a) => a.glyph));
      if (slot === null) return;
      const t = (this.joining.get(p.id) ?? 0) + dt;
      this.joining.set(p.id, t);
      if (t >= DROP_IN) {
        this.input.joinPiece(slot, p);
        if (!world.ship(slot)) {
          const joined = world.addShip(participant(this.campaign, slot));
          joined.invuln = 3;
          joined.warp = 1.3;
        }
        this.campaign.arrows[slot].glyph = p.glyph;
        this.joining.delete(p.id);
        this.audio.play('join', p.x);
      }
    }
  }

  // ------------------------------------------------------------ frame

  /** Rumble through the Board and the seat's gamepad, unless the squad turned it off. */
  private pulse(slot: number, vol: number, ms: number): void {
    if (!this.campaign.settings.rumble) return;
    boardPulse(slot, vol, ms);
    this.input.rumbleSlot(slot, ms, vol, vol * 0.7);
  }

  private stepWorld(): void {
    const world = this.world!;
    const inputs: (PilotInput | undefined)[] = [];
    this.input.bombGestureMax = [0.3, 0.55, 0.8][this.campaign.settings.bombWindow] ?? 0.55;
    this.input.assist = this.campaign.settings.assist;
    this.input.invertAim = this.campaign.settings.invertAim;
    this.input.aimSens = AIM_SENS[this.campaign.settings.aimSensIdx] ?? 1;
    this.input.fingerGain = 1.15 * (FINGER_GAINS[this.campaign.settings.fingerIdx] ?? 1);
    this.input.padDeadVal = PAD_DEADS[this.campaign.settings.padDeadIdx] ?? 0.18;
    this.input.bombKey1 = this.campaign.settings.bombKey1;
    for (const s of world.ships) {
      const src = this.input.sourceOf(s.slot);
      const takenOver = this.campaign.settings.botTakeover && s.alive && s.absent >= 5;
      inputs[s.slot] =
        this.bots > 0 || src === undefined || takenOver
          ? botInput(world, s.slot, this.bots > 0 ? { aggression: [1.25, 0.8, 1.5, 1][s.slot] ?? 1 } : {})
          : this.input.read(s.slot);
    }
    if (this.worldShieldMode) for (const s of world.ships) s.invuln = Math.max(s.invuln, 0.2);
    if (this.zenMode) {
      for (const e of world.enemies) e.fireCd = Math.max(e.fireCd, 9);
      world.hostiles.length = 0;
    }
    this.modeT += STEP;
    if ((this.mode === 'scoreattack' || this.mode === 'pacifist') && this.modeT > 180 && world.status === 'playing') {
      world.status = 'failed';
    }
    world.step(STEP, inputs);
    if (world.events.length) {
      // Feel: large explosions freeze a beat; a boss kill or a death slows time.
      for (const e of world.events) {
        const CAPTIONS: Record<string, string> = {
          bossWarning: '[Boss warning]', laserCharge: '[Laser charging]', supply: '[Supply plane]',
          playerHit: '[Hit!]', shieldHit: '[Shield hit]', bomb: '[Smart bomb]', revive: '[Reviving pilot]', bossPhase: '[Boss phase change]',
        };
        if (CAPTIONS[e.t]) {
          this.captionText = CAPTIONS[e.t];
          this.captionUntil = world.time + 2.5;
        }
        switch (e.t) {
          case 'explosion':
            if (e.size >= 3) this.freezeT = Math.max(this.freezeT, Math.min(0.22, 0.05 + 0.03 * e.size));
            break;
          case 'bossDown':
            this.freezeT = Math.max(this.freezeT, 0.12);
            this.slowT = 0.6;
            this.slowScale = 0.35;
            if (this.mode === 'bossrush' && this.rushIndex < LEVELS.length - 1) {
              this.rushIndex++;
              const parts = world.ships.map((s) => ({ slot: s.slot, loadout: { ...s.loadout }, score: s.score }));
              const next = new World(this.rushIndex, parts, (Date.now() % 100000) + 1, world.difficulty, world.modifier);
              next.ngPlus = world.ngPlus;
              next.skipToBoss();
              next.killFeed = { text: LEVELS[this.rushIndex].boss.toUpperCase(), until: 5 };
              this.world = next;
              this.acc = 0;
            }
            break;
          case 'playerDown':
            if (this.slowT <= 0) {
              this.slowT = 0.8;
              this.slowScale = 0.5;
            }
            this.pulse(e.slot, 0.7, 180);
            break;
          case 'playerHit':
            this.pulse(e.slot, 0.6, 120);
            break;
          case 'shieldHit':
            this.pulse(e.slot, 0.3, 80);
            break;
          case 'bomb':
            this.tutFlags.bomb = true;
            this.pulse(e.slot, 0.8, 250);
            break;
          case 'revive':
            this.pulse(e.slot, 0.4, 150);
            break;
          case 'pickup':
            this.tutFlags.pickup = true;
            this.pulse(e.slot, 0.25, 60);
            break;
          case 'bossWarning':
            for (let slot = 0; slot < MAX_PLAYERS; slot++) this.pulse(slot, 0.45, 300);
            break;
          default:
            break;
        }
      }
      this.renderer.handle(world.events);
      this.audio.handle(world.events);
      world.events.length = 0;
    }
  }

  frame(dt: number): void {
    this.time += dt;
    this.screenTime += dt;
    this.syncVisualSettings();
    // M toggles the mute, remembering the level to come back to.
    const mDown = this.input.isDown('KeyM');
    if (mDown && !this.muteWasDown) {
      if (this.campaign.settings.volume > 0) {
        this.mutedVolume = this.campaign.settings.volume;
        this.campaign.settings.volume = 0;
      } else {
        this.campaign.settings.volume = this.mutedVolume > 0 ? this.mutedVolume : 0.5;
      }
      this.audio.setVolume(this.campaign.settings.volume);
      this.save();
    }
    this.muteWasDown = mDown;
    this.audio.prepare(1);
    this.input.update(dt);
    this.widgets = this.layout();
    for (const n of this.input.takeNav()) {
      this.audio.unlock();
      this.nav(n);
      this.widgets = this.layout();
    }
    this.taps();
    this.widgets = this.layout();
    this.dwellPieces(dt);

    switch (this.screen) {
      case 'title':
        // A minute untouched at the title, the game flies itself.
        if (this.screenTime > 60 && ![...this.input.seats.values()].some((s) => this.input.read(s.slot)?.present)) {
          this.demo(2, this.campaign.level);
        }
        break;
      case 'lobby':
        this.reapLobby(dt);
        break;
      case 'intro':
        if (this.screenTime >= INTRO) this.go('play');
        break;
      case 'play': {
        const world = this.world!;
        // After a pause the world holds for a three-two-one count.
        if (this.resumeT > 0) {
          this.resumeT -= dt;
          const n = Math.max(1, Math.ceil(this.resumeT));
          world.banner = { text: `${n}`, until: world.time + 1 };
          if (this.resumeT <= 0) world.banner = null;
          break;
        }
        this.checkTutorial();
        if (!this.bots) {
          const anyPresent = [...this.input.seats.values()].some((s) => this.input.present(s));
          this.idlePlayT = anyPresent ? 0 : this.idlePlayT + dt;
          if (this.idlePlayT > 60 && this.mode !== 'tutorial') this.pause();
        }
        if (!this.bots) this.dropIn(dt);
        if (this.freezeT > 0) {
          this.freezeT -= dt;
        } else {
          const scale = this.slowT > 0 ? this.slowScale : 1;
          if (this.slowT > 0) this.slowT -= dt;
          this.acc = Math.min(0.2, this.acc + dt * scale);
          while (this.acc >= STEP && world.status === 'playing') {
            this.stepWorld();
            this.acc -= STEP;
          }
        }
        if (world.status !== 'playing') {
          this.endTimer += dt;
          if (this.endTimer > 1.6) this.finishMission();
        }
        break;
      }
      case 'hangar': {
        const ships = this.world?.ships ?? [];
        // A fully upgraded pilot has nothing to choose, so nobody waits for them.
        if (ships.some((s) => this.picks.has(s.slot)) && ships.every((s) => this.picks.has(s.slot) || !this.offers.get(s.slot)?.length)) {
          this.allPicked += dt;
          if (this.allPicked > HANGAR_COUNTDOWN) this.launch();
        }
        break;
      }
    }

    this.widgets = this.layout();
    this.audio.ambience(this.screen === 'play' ? this.world : null);
    this.audio.music(this.tune());
    this.renderer.draw(this.view(), dt);
  }

  /** The tune that suits what is on screen. */
  private tune(): TrackName | null {
    const world = this.world;
    if (this.screen === 'intro' || this.screen === 'play' || this.screen === 'paused') {
      if (!world || world.status !== 'playing') return null;
      // The victory blasts are heard on their own.
      if (world.boss) return world.boss.dying ? null : 'boss';
      return world.bossWarning > 0 ? 'boss' : LEVELS[world.levelIndex].theme;
    }
    // Leave room for the closing fanfare before the menu tune returns.
    if (this.screen === 'failed' || this.screen === 'victory') return this.screenTime > 3.5 ? 'title' : null;
    return 'title';
  }

  private syncVisualSettings(): void {
    const s = this.campaign.settings;
    setPlayerPalette(s.colourIdx);
    setHudMirror(s.hudLeft);
    setTouchScale(s.bigTouch ? 1.5 : 1);
    this.input.mouseSwap = s.leftMouse;
    this.dwellTime = DWELL_TIMES[s.dwellIdx] ?? 0.9;
  }

  private view(): View {
    return {
      screen: this.screen,
      time: this.time,
      screenTime: this.screenTime,
      campaign: this.campaign,
      world: this.world,
      widgets: this.widgets,
      focus: [...this.focus.values()],
      dwell: [...this.dwell.entries()]
        .filter(([id, d]) => !d.fired && d.t > 0.15 && !d.id.startsWith('pad:') && this.input.pieces.has(id))
        .map(([id, d]) => ({ x: this.input.pieces.get(id)!.x, y: this.input.pieces.get(id)!.y, progress: d.t / this.dwellTime })),
      seats: [...this.input.seats.values()].map((s) => ({ slot: s.slot, source: s.source, x: s.x, y: s.y, aim: s.aim, piece: s.source === 'piece', bomb: s.bomb })),
      // A joining Piece may be mid-flicker: its ring simply waits with it until it is seen again.
      joining: [...this.joining.entries()].flatMap(([id, t]) => {
        const p = this.input.pieces.get(id);
        if (!p) return [];
        const slot = this.input.freeSlot(p.glyph, this.campaign.arrows.map((a) => a.glyph)) ?? 0;
        return [{ x: p.x, y: p.y, progress: t / DROP_IN, slot }];
      }),
      onBoard: !!this.platform,
      hangarCountdown: this.screen === 'hangar' && this.allPicked > 0 ? Math.max(0, HANGAR_COUNTDOWN - this.allPicked) : undefined,
      notice: this.crashMsg || this.noticeMsg || (this.platform?.loadFailed() ? 'Saved progress could not be read. This session will not be saved.' : undefined),
      lifts: this.input.liftCount,
      caption: this.campaign.settings.captions && this.world && this.time < this.captionUntil ? this.captionText : undefined,
      flashWarn: this.flashWarn,
      sessionLong: this.campaign.settings.sessionReminder && this.time > 1800 && this.screen === 'title',
      codexPage: this.codexPage,
    };
  }

  // ------------------------------------------------------------ preview tools

  /** Starts a mission flown by computer pilots. Nothing is saved in this mode. */
  /** ?challenge=SEED links land here: a Random Patrol on the shared seed. */
  startChallenge(seed: number): void {
    if (!this.input.seats.size) this.input.join(0, 'touch');
    this.launchMode('random', Math.max(1, Math.floor(seed) || 1));
  }

  demo(players: number, level: number): void {
    this.bots = Math.max(1, Math.min(MAX_PLAYERS, Math.floor(players) || 1));
    this.own ??= this.campaign;
    this.campaign = newCampaign();
    this.campaign.level = Math.max(0, Math.min(LEVELS.length - 1, Math.floor(level) || 0));
    this.input.reset();
    for (let i = 0; i < this.bots; i++) this.input.join(i, 'touch');
    this.launch();
    if (this.world) this.world.killFeed = { text: 'Bots dive for crates — so should you', until: 6 };
    this.go('play');
  }

  /** Screenshot-tour hook (?boss=1): jump the current world to its boss. */
  debugSkipToBoss(): void {
    this.world?.skipToBoss();
  }

  /** Runs the mission forward without waiting for the screen. */
  advance(seconds: number): void {
    for (let i = 0; i < seconds / STEP && this.screen === 'play' && this.world?.status === 'playing'; i++) {
      this.stepWorld();
      this.renderer.fx.update(STEP);
    }
    this.renderer.draw(this.view(), 0);
  }
}
