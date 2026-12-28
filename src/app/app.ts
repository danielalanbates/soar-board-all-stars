// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Screen flow: title, hangar pads, missions, upgrades and back again.
import { MAX_PLAYERS, STEP, W } from '../core/const.ts';
import { botInput } from '../core/bot.ts';
import { bankProgress, newCampaign, participant, restartCampaign, serialize } from '../core/campaign.ts';
import type { Campaign } from '../core/campaign.ts';
import { LEVELS } from '../core/levels.ts';
import { makeRng } from '../core/rng.ts';
import type { PilotInput, UpgradeKey } from '../core/types.ts';
import { applyUpgrade, offerUpgrades, UPGRADES } from '../core/upgrades.ts';
import { World } from '../core/world.ts';
import type { Audio } from '../audio/audio.ts';
import type { TrackName } from '../audio/music.ts';
import { PIECE_GRACE } from '../input/manager.ts';
import type { InputManager, Nav, Seat } from '../input/manager.ts';
import type { Platform, PlatformPauseResult } from '../input/platform.ts';
import type { Renderer } from '../render/renderer.ts';
import { bombRect, PAUSE_RECT } from './view.ts';
import type { ScreenName, View, Widget } from './view.ts';

const DWELL = 0.9;
const PAD_DWELL = 0.35;
const DROP_IN = 1.2;
const INTRO = 3.4;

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
    this.platform?.setPauseMenu(c.settings.volume);
  }

  private save(): void {
    if (!this.bots) this.persist(serialize(this.campaign));
  }

  private go(screen: ScreenName): void {
    this.screen = screen;
    this.screenTime = 0;
    this.fresh = true;
    this.focus.clear();
    this.dwell.clear();
    this.joining.clear();
  }

  // ------------------------------------------------------------ widgets

  private layout(): Widget[] {
    const c = this.campaign;
    const button = (id: string, label: string, y: number, style: Widget['style'] = 'button', sub?: string, w = 520, x = W / 2): Widget =>
      ({ id, label, sub, style, x: x - w / 2, y, w, h: sub ? 96 : 80 });

    switch (this.screen) {
      case 'title': {
        const started = c.level > 0 || c.arrows.some((a) => a.score > 0);
        const list: Widget[] = started
          ? [
              button('continue', 'Continue', 640, 'primary', `Mission ${c.level + 1}: ${LEVELS[c.level].name}`),
              button('new', 'New Campaign', 756),
              button('settings', 'Settings', 856),
            ]
          : [button('continue', 'Take Off', 680, 'primary'), button('settings', 'Settings', 800)];
        if (this.platform) list.push({ id: 'quit', label: 'Exit', style: 'small', x: 40, y: 40, w: 180, h: 70 });
        return list;
      }
      case 'settings':
        return [
          button('vol-', 'Quieter', 500, 'button', undefined, 240, W / 2 - 140),
          button('vol+', 'Louder', 500, 'button', undefined, 240, W / 2 + 140),
          button('music', `Music: ${c.settings.music ? 'On' : 'Off'}`, 610),
          button('shake', `Screen Shake: ${c.settings.shake ? 'On' : 'Off'}`, 710),
          button('back', 'Back', 840, 'primary'),
        ];
      case 'lobby': {
        const list: Widget[] = [];
        for (let slot = 0; slot < MAX_PLAYERS; slot++) {
          const seat = this.input.seats.get(slot);
          const names = { piece: 'ARROW READY', touch: 'TOUCH PILOT', mouse: 'MOUSE PILOT', keys1: 'WASD PILOT', keys2: 'ARROW KEYS', pad: 'GAMEPAD' };
          list.push({
            id: `pad:${slot}`, label: String(slot + 1), sub: seat ? names[seat.source] : 'OPEN', style: 'pad',
            owner: slot, selected: !!seat, x: (W / 4) * slot + W / 8 - 150, y: 360, w: 300, h: 300,
          });
        }
        list.push({ ...button('launch', 'Launch', 830, 'primary'), dimmed: this.input.seats.size === 0 });
        list.push({ id: 'back', label: 'Back', style: 'small', x: 40, y: 40, w: 180, h: 70 });
        return list;
      }
      case 'paused':
        return [button('resume', 'Resume', 420, 'primary'), button('retry', 'Restart Mission', 530), button('title', 'Main Menu', 640)];
      case 'failed':
        return [button('retry', 'Try Again', 450, 'primary'), button('title', 'Main Menu', 560)];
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
    if (id.startsWith('card:')) {
      const [, slotText, key] = id.split(':');
      this.pick(Number(slotText), key as UpgradeKey);
      return;
    }
    if (id.startsWith('pad:')) {
      const slot = Number(id.slice(4));
      if (this.input.seats.has(slot)) this.input.leave(slot);
      else {
        // The mouse flies one ship, so clicking another open pad moves its pilot there.
        const old = byMouse ? this.input.seatFor('mouse') : undefined;
        if (old) this.input.leave(old.slot);
        this.input.join(slot, byMouse ? 'mouse' : 'touch');
        this.audio.play('join');
      }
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
        restartCampaign(c);
        this.save();
        this.input.reset();
        this.go('lobby');
        break;
      case 'settings':
        this.go('settings');
        break;
      case 'back':
        this.input.reset();
        this.go('title');
        break;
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
        c.settings.shake = !c.settings.shake;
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
        this.audio.resume();
        break;
      case 'retry':
        this.launch();
        this.audio.resume();
        break;
      case 'title':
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
    this.audio.play('upgrade');
    this.save();
  }

  private launch(): void {
    const slots = [...this.input.seats.keys()].sort();
    if (!slots.length) return;
    for (const seat of this.input.seats.values()) {
      if (seat.source === 'piece') this.campaign.arrows[seat.slot].glyph = seat.glyph;
    }
    this.world = new World(this.campaign.level, slots.map((s) => participant(this.campaign, s)), (Date.now() % 100000) + 1);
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
    this.lifted.clear();
    this.endTimer = 0;
    this.acc = 0;
    this.go('intro');
    this.audio.play('supply', W / 2, 0.5);
    this.audio.cue(LEVELS[this.world.levelIndex].theme);
    this.audio.cue('boss');
  }

  private finishMission(): void {
    const world = this.world!;
    bankProgress(this.campaign, world);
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
    for (const s of world.ships) this.offers.set(s.slot, offerUpgrades(this.campaign.arrows[s.slot].loadout, rng));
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
      if (n.type === 'ok') {
        if (!joinHere() && seat) this.activate('launch');
      } else if (n.type === 'back') {
        if (seat) this.input.leave(seat.slot);
        else this.activate('back');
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
      } else if (!d.fired && d.t >= DWELL) {
        const seat = this.input.claimed(p.id);
        if (w.style === 'card' && seat && seat.slot !== w.owner) continue;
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
    // input.update has already given a returning arrow its seat back, so whatever is unclaimed is new.
    for (const p of this.input.pieces.values()) {
      if (this.input.claimed(p.id)) continue;
      this.joiningMiss.delete(p.id);
      const slot = this.input.freeSlot(p.glyph, this.campaign.arrows.map((a) => a.glyph));
      if (slot === null) return;
      const t = (this.joining.get(p.id) ?? 0) + dt;
      this.joining.set(p.id, t);
      if (t >= DROP_IN) {
        this.input.joinPiece(slot, p);
        if (!world.ship(slot)) world.addShip(participant(this.campaign, slot));
        this.campaign.arrows[slot].glyph = p.glyph;
        this.joining.delete(p.id);
        this.audio.play('join', p.x);
      }
    }
  }

  // ------------------------------------------------------------ frame

  private stepWorld(): void {
    const world = this.world!;
    const inputs: (PilotInput | undefined)[] = [];
    for (const s of world.ships) inputs[s.slot] = this.bots ? botInput(world, s.slot) : this.input.read(s.slot);
    world.step(STEP, inputs);
    if (world.events.length) {
      this.renderer.handle(world.events);
      this.audio.handle(world.events);
      world.events.length = 0;
    }
  }

  frame(dt: number): void {
    this.time += dt;
    this.screenTime += dt;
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
      case 'lobby':
        this.reapLobby(dt);
        break;
      case 'intro':
        if (this.screenTime >= INTRO) this.go('play');
        break;
      case 'play': {
        const world = this.world!;
        if (!this.bots) this.dropIn(dt);
        this.acc = Math.min(0.2, this.acc + dt);
        while (this.acc >= STEP && world.status === 'playing') {
          this.stepWorld();
          this.acc -= STEP;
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
          if (this.allPicked > 1.8) this.launch();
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
        .map(([id, d]) => ({ x: this.input.pieces.get(id)!.x, y: this.input.pieces.get(id)!.y, progress: d.t / DWELL })),
      seats: [...this.input.seats.values()].map((s) => ({ slot: s.slot, source: s.source, x: s.x, y: s.y, aim: s.aim, piece: s.source === 'piece' })),
      // A joining Piece may be mid-flicker: its ring simply waits with it until it is seen again.
      joining: [...this.joining.entries()].flatMap(([id, t]) => {
        const p = this.input.pieces.get(id);
        if (!p) return [];
        const slot = this.input.freeSlot(p.glyph, this.campaign.arrows.map((a) => a.glyph)) ?? 0;
        return [{ x: p.x, y: p.y, progress: t / DROP_IN, slot }];
      }),
      onBoard: !!this.platform,
      notice: this.platform?.loadFailed() ? 'Saved progress could not be read. This session will not be saved.' : undefined,
    };
  }

  // ------------------------------------------------------------ preview tools

  /** Starts a mission flown by computer pilots. Nothing is saved in this mode. */
  demo(players: number, level: number): void {
    this.bots = Math.max(1, Math.min(MAX_PLAYERS, Math.floor(players) || 1));
    this.own ??= this.campaign;
    this.campaign = newCampaign();
    this.campaign.level = Math.max(0, Math.min(LEVELS.length - 1, Math.floor(level) || 0));
    this.input.reset();
    for (let i = 0; i < this.bots; i++) this.input.join(i, 'touch');
    this.launch();
    this.go('play');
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
