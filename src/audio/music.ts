// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Original background music, written as notes and rendered into loops.
import { makeRng } from '../core/rng.ts';

export const MUSIC_RATE = 22050;
const TAU = Math.PI * 2;

export type TrackName = 'title' | 'coast' | 'canyon' | 'city' | 'arctic' | 'strato' | 'boss';

export interface Song {
  bpm: number;
  /** MIDI note of the key. */
  root: number;
  scale: number[];
  /** Eight bars of chords, as degrees of the scale. */
  chords: number[];
  /** Two four-bar melodies. Each note is "degree above the chord:length in sixteenths", "-" rests. */
  a: string[];
  b: string[];
  /** Sixteen steps to the bar: x hits, o is an open hat. */
  kick: string;
  snare: string;
  hat: string;
  /** r root, o octave, f fifth. */
  bass: string;
  /** Chord tone to pluck on each step, or empty. */
  arp: string;
  /** Loudness of the held chords. */
  pad: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];

export const SONGS: Record<TrackName, Song> = {
  title: {
    bpm: 96, root: 62, scale: MAJOR, chords: [0, 4, 5, 3, 0, 2, 3, 4],
    a: ['0:6 2:2 4:8', '4:4 2:4 4:4 7:4', '4:6 2:2 0:4 2:4', '0:4 2:4 4:8'],
    b: ['7:4 4:4 7:4 9:4', '7:8 4:4 2:4', '4:2 5:2 4:4 2:4 0:4', '2:4 4:4 7:8'],
    kick: 'x.......x.......', snare: '....x.......x...', hat: 'x...x...x...x...',
    bass: 'r.......r...f...', arp: '0.1.2.1.0.1.2.1.', pad: 1,
  },
  coast: {
    bpm: 132, root: 60, scale: MAJOR, chords: [0, 3, 4, 0, 5, 3, 4, 4],
    a: ['0:2 2:2 4:2 7:2 4:4 2:4', '4:3 2:1 4:4 -:2 0:2 2:4', '0:2 2:2 4:4 5:2 4:2 2:4', '4:6 2:2 0:8'],
    b: ['7:4 7:2 6:2 4:4 -:4', '4:2 5:2 7:4 9:4 7:4', '4:4 2:2 4:2 7:8', '2:2 4:2 2:2 0:2 -:8'],
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.',
    bass: 'r.o.r.o.r.o.r.o.', arp: '0..1..2.0..1..2.', pad: 0.6,
  },
  canyon: {
    bpm: 140, root: 52, scale: [0, 1, 4, 5, 7, 8, 10], chords: [0, 1, 0, 6, 0, 1, 6, 0],
    a: ['0:3 1:1 2:4 1:2 0:6', '4:3 5:1 4:4 2:8', '0:2 1:2 2:2 4:2 2:4 1:4', '4:4 2:4 0:8'],
    b: ['7:6 6:2 4:4 -:4', '7:3 8:1 7:4 4:8', '4:2 4:2 5:2 4:2 2:4 4:4', '2:4 1:4 0:8'],
    kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    bass: 'r..r..r.r..r..r.', arp: '0.2.1.2.0.2.1.2.', pad: 0.5,
  },
  city: {
    bpm: 122, root: 57, scale: MINOR, chords: [0, 5, 2, 6, 0, 5, 3, 4],
    a: ['-:4 4:4 2:4 0:4', '4:6 7:2 4:8', '-:4 2:4 4:4 7:4', '6:6 4:2 2:8'],
    b: ['7:8 9:4 7:4', '4:12 2:4', '7:4 6:4 4:4 2:4', '4:16'],
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..o...o...o...o.',
    bass: 'r.r.r.r.r.r.r.o.', arp: '0123210301232103', pad: 0.8,
  },
  arctic: {
    bpm: 128, root: 59, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 3, 0, 6, 0, 3, 4, 4],
    a: ['7:8 4:4 2:4', '4:12 -:4', '7:4 9:4 11:4 9:4', '7:16'],
    b: ['4:4 7:4 4:4 2:4', '0:4 2:4 4:8', '9:6 7:2 4:8', '7:4 4:4 2:8'],
    kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.',
    bass: 'r.....r.r.....f.', arp: '0.2.3.2.1.2.3.2.', pad: 1.3,
  },
  strato: {
    bpm: 150, root: 61, scale: [0, 2, 3, 5, 7, 8, 11], chords: [0, 5, 3, 4, 0, 5, 4, 4],
    a: ['0:4 4:4 7:6 6:2', '4:4 2:4 4:8', '0:2 2:2 4:2 7:2 9:4 7:4', '4:8 7:8'],
    b: ['7:3 7:1 7:4 9:4 11:4', '9:6 7:2 4:8', '7:2 6:2 4:2 2:2 4:4 7:4', '9:4 7:4 4:8'],
    kick: 'x..x..x.x..x..x.', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx',
    bass: 'r.ror.ror.ror.ro', arp: '0121012101210121', pad: 0.7,
  },
  boss: {
    // Deliberately unlike every level tune: faster, minor-phrygian, a driving
    // sixteenth bass and a relentless arp, so a boss encounter is unmistakable.
    bpm: 178, root: 50, scale: [0, 1, 3, 5, 7, 8, 10], chords: [0, 1, 0, 1, 0, 5, 1, 0],
    a: ['0:2 -:2 0:2 -:2 4:4 2:4', '0:2 -:2 0:2 -:2 5:8', '7:4 4:4 2:4 1:4', '0:8 -:8'],
    b: ['7:2 7:2 8:2 7:2 4:8', '7:2 7:2 8:2 7:2 11:8', '9:4 7:4 5:4 4:4', '4:4 2:4 0:8'],
    kick: 'x.x.x.x.x.x.x.x.', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx',
    bass: 'rorororororororo', arp: '0303030303030303', pad: 0.35,
  },
};

/** The sixteen-bar form: which melody bar and which chord each bar uses. */
export function form(song: Song): { melody: string; chord: number }[] {
  return Array.from({ length: 16 }, (_, bar) => ({
    melody: (bar >= 8 && bar < 12 ? song.b : song.a)[bar % 4],
    chord: song.chords[bar % 8],
  }));
}

export function parseBar(bar: string): { degree: number | null; length: number }[] {
  return bar.split(' ').map((token) => {
    const [degree, length] = token.split(':');
    return { degree: degree === '-' ? null : Number(degree), length: Number(length) };
  });
}

type Voice = 'lead' | 'bass' | 'arp' | 'pad';

const VOICES: Record<Voice, { attack: number; release: number; decay: number; sustain: number; cutoff: number; gain: number }> = {
  lead: { attack: 0.012, release: 0.09, decay: 0.2, sustain: 0.7, cutoff: 3200, gain: 0.2 },
  bass: { attack: 0.005, release: 0.04, decay: 0.12, sustain: 0.6, cutoff: 620, gain: 0.34 },
  arp: { attack: 0.003, release: 0.04, decay: 0.09, sustain: 0, cutoff: 4200, gain: 0.13 },
  pad: { attack: 0.22, release: 0.3, decay: 1, sustain: 1, cutoff: 1100, gain: 0.05 },
};

/** Writes one note. Tails that pass the end wrap to the start, so the loop has no seam. */
function note(out: Float32Array, at: number, seconds: number, midi: number, voice: Voice, gain = 1): void {
  const v = VOICES[voice];
  const freq = 440 * 2 ** ((midi - 69) / 12);
  const n = Math.floor((seconds + v.release) * MUSIC_RATE);
  const k = 1 - Math.exp((-TAU * v.cutoff) / MUSIC_RATE);
  let a = 0;
  let b = 0.37;
  let y = 0;
  const fall = Math.exp(-1 / (v.decay * MUSIC_RATE));
  let left = 1;
  let j = at % out.length;
  const rise = v.attack * MUSIC_RATE;
  const hold = seconds * MUSIC_RATE;
  const tail = v.release * MUSIC_RATE;
  const detune = voice === 'pad' ? 0.004 : 0;
  for (let i = 0; i < n; i++) {
    const t = i / MUSIC_RATE;
    const vibrato = voice === 'lead' && t > 0.16 ? 1 + Math.sin(t * TAU * 5.5) * 0.005 : 1;
    const step = (freq * vibrato) / MUSIC_RATE;
    a += step * (1 - detune);
    if (a >= 1) a -= 1;
    b += step * (1 + detune);
    if (b >= 1) b -= 1;
    let x: number;
    if (voice === 'lead') x = (a < 0.5 ? 0.5 : -0.5) + (b * 2 - 1) * 0.5;
    else if (voice === 'bass') x = (a * 2 - 1) * 0.6 + Math.sin(a * TAU) * 0.8;
    else if (voice === 'arp') x = a < 0.25 ? 1 : -0.33;
    else x = a + b - 1;
    y += k * (x - y);
    if (i > rise) left *= fall;
    const env = (i < rise ? i / rise : 1) * (v.sustain + (1 - v.sustain) * left) * (i > hold ? Math.max(0, 1 - (i - hold) / tail) : 1);
    out[j] += y * env * v.gain * gain;
    if (++j === out.length) j = 0;
  }
}

function kick(out: Float32Array, at: number): void {
  let phase = 0;
  for (let i = 0; i < MUSIC_RATE * 0.3; i++) {
    const t = i / MUSIC_RATE;
    phase += (46 + 120 * Math.exp(-t * 30)) / MUSIC_RATE;
    out[(at + i) % out.length] += Math.sin(phase * TAU) * Math.min(1, t / 0.002) * Math.exp(-t / 0.11) * 0.75;
  }
}

/** Snares and hats are noise with the low end taken off. */
function hiss(out: Float32Array, at: number, tau: number, gain: number, cutoff: number, tone: number, rng: () => number): void {
  const k = 1 - Math.exp((-TAU * cutoff) / MUSIC_RATE);
  let low = 0;
  for (let i = 0; i < MUSIC_RATE * tau * 5; i++) {
    const t = i / MUSIC_RATE;
    const x = rng() * 2 - 1;
    low += k * (x - low);
    const body = tone ? Math.sin(t * TAU * tone) * 0.6 : 0;
    out[(at + i) % out.length] += (x - low + body) * Math.min(1, t / 0.001) * Math.exp(-t / tau) * gain;
  }
}

export function renderSong(name: TrackName): Float32Array {
  const song = SONGS[name];
  const step = Math.round((MUSIC_RATE * 60) / song.bpm / 4);
  const bars = form(song);
  const out = new Float32Array(bars.length * 16 * step);
  const lead = new Float32Array(out.length);
  const rng = makeRng(song.bpm * 31 + song.root);
  const sixteenth = step / MUSIC_RATE;
  const midi = (degree: number, octave: number): number => {
    const n = song.scale.length;
    return song.root + 12 * (octave + Math.floor(degree / n)) + song.scale[((degree % n) + n) % n];
  };

  bars.forEach(({ melody, chord }, bar) => {
    const start = bar * 16 * step;
    for (const tone of [0, 2, 4]) note(out, start, 16 * sixteenth * 0.96, midi(chord + tone, 0), 'pad', song.pad);

    let pos = 0;
    for (const { degree, length } of parseBar(melody)) {
      if (degree !== null) note(lead, start + pos * step, length * sixteenth * 0.9, midi(chord + degree, 1), 'lead');
      pos += length;
    }

    for (let i = 0; i < 16; i++) {
      const at = start + i * step;
      const bass = song.bass[i];
      if (bass !== '.') note(out, at, sixteenth * 1.4, midi(chord + (bass === 'f' ? 4 : 0), bass === 'o' ? -1 : -2), 'bass');
      const arp = song.arp[i];
      if (arp && arp !== '.') note(out, at, sixteenth, midi(chord + [0, 2, 4, 7][Number(arp)], 1), 'arp');
      if (song.kick[i] === 'x') kick(out, at);
      // Every eighth bar ends on a short roll.
      if (song.snare[i] === 'x' || (bar % 8 === 7 && i >= 12)) hiss(out, at, 0.06, 0.24, 1400, 190, rng);
      if (song.hat[i] !== '.') hiss(out, at, song.hat[i] === 'o' ? 0.07 : 0.018, 0.09, 6000, 0, rng);
    }
  });

  const delay = step * 3;
  for (let i = 0; i < lead.length; i++) out[i] += lead[i] + lead[(i - delay + lead.length) % lead.length] * 0.28;

  let peak = 0;
  for (let i = 0; i < out.length; i++) {
    out[i] = Math.tanh(out[i] * 1.1);
    peak = Math.max(peak, Math.abs(out[i]));
  }
  if (peak > 0) for (let i = 0; i < out.length; i++) out[i] *= 0.85 / peak;
  return out;
}
