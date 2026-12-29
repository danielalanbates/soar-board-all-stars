// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import { W } from '../core/const.ts';
import type { SimEvent } from '../core/types.ts';
import type { World } from '../core/world.ts';
import { MUSIC_RATE, renderSong } from './music.ts';
import type { TrackName } from './music.ts';
import { LOOPS, RATE, SOUNDS } from './synth.ts';
import type { LoopName, SoundName } from './synth.ts';

/** Overall level at full volume. The default slider sits at half of this. */
const CEILING = 0.55;
/** Music sits under the effects. */
const MUSIC_LEVEL = 0.34;

interface Voice {
  gain: GainNode;
  pan: StereoPannerNode;
}

export class Audio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<SoundName, AudioBuffer>();
  private loops = new Map<LoopName, Voice>();
  private last = new Map<SoundName, number>();
  private live = new Map<SoundName, number>();
  private pending: SoundName[] = [];
  private volume = 0.5;
  private songs = new Map<TrackName, AudioBuffer>();
  private track: { name: TrackName; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private musicOn = true;
  private beatFrames = 0;

  /** Browsers only start audio after a touch, click or key press. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
      return;
    }
    try {
      this.ctx = new AudioContext();
    } catch {
      return;
    }
    const squash = this.ctx.createDynamicsCompressor();
    squash.threshold.value = -16;
    squash.ratio.value = 5;
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume * CEILING;
    this.master.connect(squash).connect(this.ctx.destination);
    this.pending = Object.keys(SOUNDS) as SoundName[];
    this.prepare(6);
    for (const name of Object.keys(LOOPS) as LoopName[]) this.startLoop(name);
  }

  private toBuffer(data: Float32Array): AudioBuffer {
    const b = this.ctx!.createBuffer(1, data.length, RATE);
    b.getChannelData(0).set(data);
    return b;
  }

  /** Builds a few sounds per frame so the first screen never stutters. */
  prepare(count = 1): void {
    if (!this.ctx) return;
    while (count-- > 0 && this.pending.length) {
      const name = this.pending.shift()!;
      if (!this.buffers.has(name)) this.buffers.set(name, this.toBuffer(SOUNDS[name]()));
    }
  }

  private startLoop(name: LoopName): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.toBuffer(LOOPS[name]());
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const pan = ctx.createStereoPanner();
    src.connect(gain).connect(pan).connect(this.master!);
    src.start();
    this.loops.set(name, { gain, pan });
  }

  private mono = false;
  private balance = 0;

  /** Flatten panning for mono listeners. */
  setMono(on: boolean): void {
    this.mono = on;
  }

  /** Constant pan offset, -0.6 (left) to 0.6 (right). */
  setBalance(v: number): void {
    this.balance = Math.max(-0.6, Math.min(0.6, v));
  }

  private panFor(x: number): number {
    const base = this.mono ? 0 : Math.max(-0.85, Math.min(0.85, (x / W) * 2 - 1));
    return Math.max(-0.9, Math.min(0.9, base + (this.mono ? 0 : this.balance)));
  }

  setVolume(v: number): void {
    this.volume = v;
    if (this.master) this.master.gain.value = v * CEILING;
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
  }

  /** Renders a tune ahead of time, so it is ready when its moment comes. */
  cue(name: TrackName): void {
    if (!this.ctx || !this.musicOn || this.songs.has(name)) return;
    const data = renderSong(name);
    const buffer = this.ctx.createBuffer(1, data.length, MUSIC_RATE);
    buffer.getChannelData(0).set(data);
    this.songs.set(name, buffer);
  }

  /** Keeps the wanted tune looping, fading between tunes. Safe to call every frame. */
  music(name: TrackName | null): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.master) return;
    const want = this.musicOn ? name : null;
    if (want === (this.track?.name ?? null)) return;
    const now = ctx.currentTime;
    if (this.track) {
      this.track.gain.gain.setTargetAtTime(0, now, 0.15);
      this.track.src.stop(now + 0.9);
      this.track = null;
    }
    if (!want) return;
    this.cue(want);
    const src = ctx.createBufferSource();
    src.buffer = this.songs.get(want)!;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(MUSIC_LEVEL, now + 0.8);
    src.connect(gain).connect(this.master);
    src.start();
    this.track = { name: want, src, gain };
  }

  suspend(): void {
    void this.ctx?.suspend();
  }

  resume(): void {
    void this.ctx?.resume();
  }

  play(name: SoundName, x = W / 2, gain = 1, rate = 1, gap = 0.03, voices = 4): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.master) return;
    const now = ctx.currentTime;
    if (now - (this.last.get(name) ?? -1) < gap || (this.live.get(name) ?? 0) >= voices) return;
    let buffer = this.buffers.get(name);
    if (!buffer) {
      buffer = this.toBuffer(SOUNDS[name]());
      this.buffers.set(name, buffer);
    }
    this.last.set(name, now);
    this.live.set(name, (this.live.get(name) ?? 0) + 1);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = gain;
    const pan = ctx.createStereoPanner();
    pan.pan.value = this.panFor(x);
    src.connect(g).connect(pan).connect(this.master);
    src.onended = () => this.live.set(name, Math.max(0, (this.live.get(name) ?? 1) - 1));
    src.start();
  }

  private setLoop(name: LoopName, level: number, x = W / 2): void {
    const v = this.loops.get(name);
    if (!v || !this.ctx) return;
    v.gain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.12);
    v.pan.pan.setTargetAtTime(this.panFor(x), this.ctx.currentTime, 0.12);
  }

  /** Engine noise follows whatever is actually on screen. */
  ambience(world: World | null): void {
    if (!world) {
      for (const name of this.loops.keys()) this.setLoop(name, name === 'wind' ? 0.05 : 0);
      return;
    }
    const group = (kinds: string[]) => {
      const list = world.enemies.filter((e) => kinds.includes(e.kind) && e.y > -60);
      const x = list.length ? list.reduce((s, e) => s + e.x, 0) / list.length : W / 2;
      return { n: list.length, x };
    };
    const props = group(['scout', 'fighter', 'bomber', 'supply']);
    const jets = group(['jet', 'stealth', 'missile']);
    const helis = group(['heli', 'drone']);
    const blimps = group(['blimp']);
    const boss = world.boss && !world.boss.dying ? world.boss.kind : null;
    this.setLoop('prop', Math.min(0.09, props.n * 0.018) + (boss === 'colossus' ? 0.03 : 0), props.x);
    this.setLoop('jet', Math.min(0.2, jets.n * 0.05) + (boss === 'aces' || boss === 'leviathan' || boss === 'carrier' ? 0.18 : 0), jets.x);
    this.setLoop('heli', Math.min(0.26, helis.n * 0.05), helis.x);
    this.setLoop('blimp', Math.min(0.25, blimps.n * 0.15) + (boss === 'zeppelin' ? 0.26 : 0), blimps.x);
    this.setLoop('wind', world.level.theme === 'arctic' ? 0.24 : 0.09);
    // Last ship flying: a soft heartbeat under the fight.
    const alive = world.ships.filter((s) => s.alive);
    if (world.status === 'playing' && alive.length === 1) {
      this.beatFrames++;
      if (this.beatFrames >= 60) {
        this.beatFrames = 0;
        this.play('hit', alive[0].x, 0.15, 0.5, 0.5, 1);
      }
    } else {
      this.beatFrames = 0;
    }
  }

  handle(events: SimEvent[]): void {
    for (const e of events) {
      const vary = 0.95 + Math.random() * 0.1;
      switch (e.t) {
        case 'shot': {
          // Heavier cannon ranks sound heavier; faster guns pitch up a little.
          const sound = e.cannon >= 6 ? 'cannon3' : e.cannon >= 3 ? 'cannon2' : 'cannon1';
          this.play(sound, e.x, 0.2, [1, 1.07, 0.94, 1.13][e.slot] * vary * (1 + 0.03 * e.rate), 0.045, 5);
          break;
        }
        case 'missile':
          this.play('missile', e.x, 0.25, vary, 0.2, 3);
          break;
        case 'enemyShot':
          this.play('enemyGun', e.x, 0.2, vary * 0.9, 0.09, 3);
          break;
        case 'rocket':
          this.play('rocket', e.x, 0.4, vary, 0.15, 3);
          break;
        case 'bombDrop':
          this.play('bombDrop', e.x, 0.5, vary, 0.25, 3);
          break;
        case 'explosion': {
          const comboPitch = 1 + 0.04 * Math.min(e.combo ?? 0, 10);
          if (e.size >= 4) this.play('explodeHuge', e.x, 1, comboPitch, 0.3, 2);
          else if (e.size === 3) this.play('explodeLarge', e.x, 0.75, vary * comboPitch, 0.12, 3);
          else if (e.size === 2) this.play('explodeMedium', e.x, 0.6, vary * comboPitch, 0.08, 3);
          else this.play(Math.random() < 0.5 ? 'explodeSmall' : 'explodeSmall2', e.x, 0.45, vary * comboPitch, 0.05, 4);
          break;
        }
        case 'hit':
          this.play(e.armored ? 'armor' : 'hit', e.x, e.armored ? 0.16 : 0.22, vary * 1.05, 0.06, 3);
          break;
        case 'playerHit':
          this.play('playerHit', e.x, 0.95);
          break;
        case 'playerDown':
          this.play('playerDown', e.x, 0.92);
          break;
        case 'shieldHit':
          this.play('shield', e.x, 0.7, vary);
          break;
        case 'shieldFull':
          this.play('shieldFull', e.x, 0.5, vary);
          break;
        case 'tesla':
          this.play('zap', (e.x + e.x2) / 2, 0.45, vary, 0.05, 3);
          break;
        case 'flak':
          this.play('flakFire', e.x, 0.45, vary, 0.08, 4);
          break;
        case 'flakBurst':
          this.play('flakBurst', e.x, 0.5, vary, 0.06, 4);
          break;
        case 'nova':
          this.play('novaPulse', e.x, 0.6, vary, 0.2, 2);
          break;
        case 'intercept':
          this.play('intercept', e.x, 0.35, vary, 0.08, 3);
          break;
        case 'perfect':
          this.play('perfectWave', e.x, 0.7);
          break;
        case 'pickup':
          this.play(e.kind === 'repair' ? 'repair' : 'upgrade', e.x, 0.8, vary);
          if (e.epic) this.play('upgrade', e.x, 0.5, vary * 1.5, 0.1);
          break;
        case 'bomb':
          this.play('smartBomb', e.x, 1);
          break;
        case 'bombWarn':
          this.play('bombWarn', e.x, 0.55, vary, 0.05, 3);
          break;
        case 'respawn':
          this.play('respawn', e.x, 0.7);
          break;
        case 'revive':
          this.play('revive', e.x, 0.85, vary);
          break;
        case 'graze':
          this.play('graze', e.x, 0.32, vary, 0.05, 3);
          break;
        case 'bossPhase':
          this.play('bossPhase', W / 2, 0.65);
          break;
        case 'jetPass':
          this.play('jetPass', e.x, 0.55, vary, 0.3, 3);
          break;
        case 'supply':
          this.play('supply', e.x < 0 ? 200 : W - 200, 0.6);
          break;
        case 'crateDrop': {
          const centerDist = Math.abs(e.x - W / 2) / (W / 2);
          this.play('crate', e.x, 0.48 - 0.16 * centerDist, vary, 0.1);
          break;
        }
        case 'launch':
          this.play('launch', e.x, 0.5, vary, 0.2);
          break;
        case 'laserCharge':
          this.play('laserCharge', e.x, 0.6, 1, 0.3, 2);
          break;
        case 'laser':
          this.play('laser', e.x, 0.6, 1, 0.3, 2);
          break;
        case 'bossWarning':
          this.play('siren', W / 2, 0.6);
          break;
        case 'bossDown':
          this.play('bossDown', W / 2, 0.88);
          break;
        case 'cleared':
          this.play('fanfare', W / 2, 0.7);
          break;
        case 'failed':
          this.play('defeat', W / 2, 0.7);
          break;
      }
    }
  }
}
