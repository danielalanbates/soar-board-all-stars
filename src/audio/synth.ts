// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Every sound in the game is synthesised here from noise, resonances and envelopes.
// The functions are pure so they can be checked without a sound card.
import { makeRng } from '../core/rng.ts';

export const RATE = 32000;
const TAU = Math.PI * 2;

type Buf = Float32Array;

const buf = (seconds: number): Buf => new Float32Array(Math.ceil(seconds * RATE));

function noise(seconds: number, seed: number): Buf {
  const rng = makeRng(seed);
  const out = buf(seconds);
  for (let i = 0; i < out.length; i++) out[i] = rng() * 2 - 1;
  return out;
}

/** Biquad filter whose frequency may move over time. */
function filter(x: Buf, type: 'low' | 'high' | 'band', freq: number | ((t: number) => number), q = 0.707): Buf {
  const out = new Float32Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let a1 = 0;
  let a2 = 0;
  for (let i = 0; i < x.length; i++) {
    if (i === 0 || (typeof freq === 'function' && i % 32 === 0)) {
      const f = Math.min(RATE * 0.45, Math.max(20, typeof freq === 'function' ? freq(i / RATE) : freq));
      const w = (TAU * f) / RATE;
      const alpha = Math.sin(w) / (2 * q);
      const cos = Math.cos(w);
      const a0 = 1 + alpha;
      if (type === 'low') {
        b0 = (1 - cos) / 2 / a0;
        b1 = (1 - cos) / a0;
        b2 = b0;
      } else if (type === 'high') {
        b0 = (1 + cos) / 2 / a0;
        b1 = -(1 + cos) / a0;
        b2 = b0;
      } else {
        b0 = alpha / a0;
        b1 = 0;
        b2 = -alpha / a0;
      }
      a1 = (-2 * cos) / a0;
      a2 = (1 - alpha) / a0;
    }
    const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

/** Oscillator with a pitch that can change over time. */
function tone(seconds: number, freq: number | ((t: number) => number), shape: 'sine' | 'saw' | 'square' = 'sine'): Buf {
  const out = buf(seconds);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const f = typeof freq === 'function' ? freq(i / RATE) : freq;
    phase = (phase + f / RATE) % 1;
    out[i] = shape === 'sine' ? Math.sin(phase * TAU) : shape === 'saw' ? phase * 2 - 1 : phase < 0.5 ? 1 : -1;
  }
  return out;
}

function env(x: Buf, fn: (t: number) => number): Buf {
  for (let i = 0; i < x.length; i++) x[i] *= fn(i / RATE);
  return x;
}

const decay = (tau: number, attack = 0.002) => (t: number) => Math.min(1, t / attack) * Math.exp(-t / tau);

function mix(seconds: number, ...layers: [Buf, number, number?][]): Buf {
  const out = buf(seconds);
  for (const [layer, gain, at = 0] of layers) {
    const start = Math.floor(at * RATE);
    for (let i = 0; i < layer.length && i + start < out.length; i++) out[i + start] += layer[i] * gain;
  }
  return out;
}

/** Scales to a peak and fades the last few milliseconds so nothing clicks. */
function finish(x: Buf, peak = 0.9, drive = 0, fadeOut = true): Buf {
  if (drive > 0) for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * drive);
  let max = 0;
  for (const v of x) max = Math.max(max, Math.abs(v));
  if (max > 0) for (let i = 0; i < x.length; i++) x[i] *= peak / max;
  const fade = fadeOut ? Math.min(x.length, Math.floor(RATE * 0.006)) : 0;
  for (let i = 0; i < fade; i++) x[x.length - 1 - i] *= i / fade;
  return x;
}

/** Turns a buffer into a seamless loop by crossfading its tail into its head. */
function loop(x: Buf, overlap = 0.25): Buf {
  const n = Math.floor(overlap * RATE);
  const out = new Float32Array(x.length - n);
  out.set(x.subarray(0, out.length));
  for (let i = 0; i < n; i++) {
    const k = i / n;
    out[i] = x[i] * Math.sin((k * Math.PI) / 2) + x[out.length + i] * Math.cos((k * Math.PI) / 2);
  }
  return out;
}

/** Struck metal: a handful of inharmonic partials dying at different speeds. */
function metal(seconds: number, partials: number[], tau: number): Buf {
  const out = buf(seconds);
  partials.forEach((f, k) => {
    const t = env(tone(seconds, f), decay(tau / (1 + k * 0.45), 0.0008));
    for (let i = 0; i < out.length; i++) out[i] += t[i] / (1 + k * 0.5);
  });
  return out;
}

function gunshot(seed: number, pitch: number): Buf {
  const crack = env(filter(noise(0.05, seed), 'high', 2400), decay(0.006, 0.0004));
  const body = env(filter(noise(0.16, seed + 1), 'band', 850 * pitch, 0.9), decay(0.035, 0.001));
  const thump = env(tone(0.16, (t) => (150 * pitch) * Math.exp(-t * 14) + 55), decay(0.045, 0.001));
  const action = metal(0.06, [2300 * pitch, 3900 * pitch], 0.012);
  const tail = env(filter(noise(0.24, seed + 2), 'low', 1400), decay(0.08, 0.01));
  return finish(mix(0.26, [crack, 0.8], [body, 1.6], [thump, 0.9], [action, 0.12, 0.012], [tail, 0.28]), 0.85, 1.6);
}

function explosion(seed: number, size: number, seconds: number): Buf {
  const rng = makeRng(seed);
  const crack = env(filter(noise(0.09, seed + 1), 'high', 1200), decay(0.014, 0.0005));
  const roar = env(
    filter(noise(seconds, seed + 2), 'low', (t) => 3200 / size * Math.exp(-t * 4.5 / size) + 110, 0.8),
    decay(seconds * 0.24, 0.006),
  );
  const boom = env(tone(seconds, (t) => (95 / Math.sqrt(size)) * Math.exp(-t * 2.2) + 26), decay(seconds * 0.22, 0.008));
  const rumble = env(filter(noise(seconds, seed + 3), 'low', 130), decay(seconds * 0.34, 0.05));
  const debris = buf(seconds);
  const pieces = Math.round(26 * size);
  for (let k = 0; k < pieces; k++) {
    const at = Math.floor((0.05 + rng() ** 1.6 * seconds * 0.7) * RATE);
    const len = Math.floor((0.002 + rng() * 0.012) * RATE);
    const amp = (1 - at / debris.length) * (0.3 + rng() * 0.7);
    for (let i = 0; i < len && at + i < debris.length; i++) debris[at + i] += (rng() * 2 - 1) * amp * (1 - i / len);
  }
  return finish(
    mix(seconds, [crack, 0.9], [roar, 2.2], [boom, 1.25], [rumble, 1.8], [filter(debris, 'band', 2100, 0.7), 0.8]),
    0.95, 1.9,
  );
}

/** Engine note built from a firing frequency and its harmonics, shaken by propeller blades. */
function propLoop(seed: number): Buf {
  // A soft prop wash, not a tonal drone: chopped air with no saw fundamental,
  // so the loop can sit under a fight without humming like a drill.
  const length = 2.25;
  const blades = (t: number) => 0.55 + 0.45 * Math.abs(Math.sin(t * Math.PI * 9));
  const air = filter(noise(length, seed), 'band', 480, 0.7);
  const exhaust = filter(noise(length, seed + 5), 'low', 320);
  const out = mix(length, [air, 1], [exhaust, 0.5]);
  return finish(loop(env(filter(out, 'low', 750), blades)), 0.5, 0, false);
}

function jetLoop(seed: number): Buf {
  const length = 2.5;
  const roar = filter(noise(length, seed), 'band', 620, 0.5);
  const hiss = filter(noise(length, seed + 1), 'high', 3200);
  const whine = env(tone(length, 2350), (t) => 0.8 + 0.2 * Math.sin(t * TAU * 4));
  return finish(loop(mix(length, [roar, 1.3], [hiss, 0.25], [whine, 0.04])), 0.6, 0, false);
}

function heliLoop(seed: number): Buf {
  // Eleven blade passes a second; the loop holds a whole number of them.
  const length = 2 + 0.25;
  const slap = env(filter(noise(length, seed), 'low', 700, 0.9), (t) => Math.pow(Math.max(0, Math.sin(t * Math.PI * 11)) , 6));
  const turbine = tone(length, 640);
  const wash = filter(noise(length, seed + 1), 'band', 260, 0.7);
  return finish(loop(mix(length, [slap, 2.6], [turbine, 0.035], [wash, 0.45])), 0.75, 0, false);
}

/** A slow airship: heavy propellers chopping the air, a soft piston engine and creaking rigging. */
function blimpLoop(seed: number): Buf {
  const length = 4 + 0.25;
  // Five and a half blade passes a second, a whole number of them to the loop.
  const blade = (t: number) => (0.5 + 0.5 * Math.cos(t * TAU * 5.5)) ** 3;
  const whoosh = env(filter(noise(length, seed), 'band', (t) => 380 + blade(t) * 260, 1.1), (t) => 0.12 + blade(t));
  const beat = (t: number) => (t * 11) % 1 / 11;
  const piston = env(tone(length, (t) => 120 - beat(t) * 500), (t) => Math.exp(-beat(t) / 0.022));
  const clatter = env(filter(noise(length, seed + 1), 'band', 900, 2), (t) => Math.exp(-beat(t) / 0.006));
  const air = filter(noise(length, seed + 2), 'band', 1700, 0.8);
  const creak = (at: number, from: number) =>
    env(tone(0.5, (t) => from + t * 90 + Math.sin(t * TAU * 31) * 24, 'saw'), (t) => Math.sin((Math.PI * t) / 0.5) ** 2 * (at > 0 ? 1 : 0));
  const out = mix(length, [whoosh, 2.6], [piston, 0.5], [clatter, 0.7], [air, 0.12],
    [filter(creak(1, 310), 'band', 620, 6), 0.16, 0.9], [filter(creak(1, 250), 'band', 500, 6), 0.12, 2.8]);
  return finish(loop(filter(out, 'high', 90)), 0.7, 0, false);
}

function windLoop(seed: number): Buf {
  const length = 4.5;
  const gust = filter(noise(length, seed), 'band', (t) => 420 + Math.sin(t * TAU / 4) * 140, 0.6);
  return finish(loop(mix(length, [gust, 1])), 0.45, 0, false);
}

/** Brass section: detuned saws with a filter that opens on each note. */
function brass(notes: [number, number, number][], seconds: number): Buf {
  const layers: [Buf, number, number][] = [];
  for (const [freq, at, dur] of notes) {
    for (const detune of [0.994, 1, 1.006]) {
      const raw = tone(dur + 0.1, (t) => freq * detune * (1 + Math.sin(t * TAU * 5.5) * 0.004), 'saw');
      const soft = filter(raw, 'low', (t) => 500 + 2600 * Math.min(1, t / 0.07) * Math.exp(-t * 1.2), 0.8);
      layers.push([env(soft, (t) => Math.min(1, t / 0.03) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.1) : 1)), 0.33, at]);
    }
  }
  return finish(mix(seconds, ...layers), 0.75);
}

export const SOUNDS = {
  cannon1: () => gunshot(11, 1),
  cannon2: () => gunshot(23, 1.09),
  cannon3: () => gunshot(37, 0.93),
  enemyGun: () => finish(filter(gunshot(53, 0.68), 'low', 2600), 0.7),
  missile: () => {
    const ignite = env(filter(noise(0.08, 61), 'high', 900), decay(0.02));
    const burn = env(filter(noise(0.7, 62), 'band', (t) => 500 + 2600 * Math.min(1, t / 0.45), 0.8), (t) => Math.min(1, t / 0.02) * Math.exp(-t / 0.22));
    return finish(mix(0.7, [ignite, 0.9], [burn, 2]), 0.7, 1.4);
  },
  rocket: () => {
    const burn = env(filter(noise(0.8, 67), 'band', (t) => 2000 - 1500 * t, 1), (t) => Math.min(1, t / 0.05) * Math.exp(-t / 0.3));
    return finish(mix(0.8, [burn, 1]), 0.6);
  },
  explodeSmall: () => explosion(71, 0.8, 0.8),
  explodeSmall2: () => explosion(79, 0.9, 0.9),
  explodeMedium: () => explosion(83, 1.3, 1.4),
  explodeLarge: () => explosion(97, 2, 2.4),
  explodeHuge: () => explosion(101, 3.2, 4),
  hit: () => finish(mix(0.14, [metal(0.14, [1850, 2930, 4410], 0.035), 0.6], [env(filter(noise(0.03, 107), 'high', 3000), decay(0.005)), 0.8]), 0.6),
  armor: () => finish(mix(0.45, [metal(0.45, [1240, 2085, 3370, 5120], 0.13), 0.8], [env(filter(noise(0.02, 109), 'high', 4000), decay(0.004)), 0.7]), 0.65),
  playerHit: () => {
    const thud = env(tone(0.5, (t) => 130 * Math.exp(-t * 9) + 40), decay(0.14));
    const crunch = env(filter(noise(0.4, 113), 'low', 2200), decay(0.07));
    const alarm = env(tone(0.45, (t) => (t < 0.22 ? 880 : 660), 'square'), (t) => (t > 0.08 ? 0.5 : 0));
    return finish(mix(0.55, [thud, 1.4], [crunch, 1.5], [metal(0.5, [430, 710, 1180], 0.11), 0.5], [filter(alarm, 'low', 2400), 0.18]), 0.95, 1.7);
  },
  shield: () => {
    const zap = env(tone(0.45, (t) => 1500 * Math.exp(-t * 6) + 200, 'saw'), decay(0.13));
    const fizz = env(filter(noise(0.45, 127), 'band', 3400, 2), decay(0.09));
    return finish(mix(0.45, [filter(zap, 'low', 3000), 0.6], [fizz, 1.6], [metal(0.45, [620, 933], 0.16), 0.5]), 0.75);
  },
  upgrade: () => {
    const ratchet = buf(0.3);
    for (let k = 0; k < 6; k++) {
      const c = env(filter(noise(0.02, 149 + k), 'band', 2200 + k * 220, 4), decay(0.004, 0.0003));
      ratchet.set(c, Math.floor(k * 0.038 * RATE));
    }
    return finish(mix(1.1, [ratchet, 2.4], [metal(0.9, [784, 1568, 2355], 0.28), 0.45, 0.22], [metal(0.8, [1175, 2350], 0.26), 0.4, 0.34]), 0.75);
  },
  repair: () => finish(mix(0.7, [metal(0.5, [523, 1046], 0.2), 0.5], [metal(0.5, [784, 1568], 0.2), 0.5, 0.13], [env(filter(noise(0.3, 151), 'high', 5000), decay(0.1, 0.03)), 0.2]), 0.65),
  bombDrop: () => finish(env(tone(1.3, (t) => 1650 - 900 * t + Math.sin(t * TAU * 9) * 14), (t) => Math.min(1, t / 0.25) * Math.min(1, (1.3 - t) / 0.2) * (0.5 + t * 0.4)), 0.28),
  smartBomb: () => {
    const suck = env(filter(noise(0.35, 157), 'band', (t) => 300 + t * 7000, 2), (t) => (t / 0.35) ** 2);
    return finish(mix(3.2, [suck, 1.4], [explosion(163, 2.8, 2.8), 1.1, 0.32], [env(tone(2.4, (t) => 62 * Math.exp(-t * 0.8) + 24), decay(0.7, 0.02)), 0.9, 0.32]), 0.98, 1.3);
  },
  jetPass: () => {
    const shape = (t: number) => Math.exp(-(((t - 0.55) / 0.28) ** 2));
    const air = env(filter(noise(1.3, 167), 'band', (t) => 420 + 2600 * shape(t), 0.9), shape);
    const whine = env(tone(1.3, (t) => (t < 0.55 ? 1900 : 1900 - 1000 * Math.min(1, (t - 0.55) * 4))), shape);
    return finish(mix(1.3, [air, 2.2], [whine, 0.07]), 0.8);
  },
  supply: () => {
    const engines = env(filter(mix(2.6, [tone(2.6, (t) => 108 - t * 9, 'saw'), 0.6], [tone(2.6, (t) => 112 - t * 9, 'saw'), 0.6], [noise(2.6, 173), 0.35]), 'low', 700), (t) => Math.sin((Math.PI * t) / 2.6) * (0.7 + 0.3 * Math.abs(Math.sin(t * Math.PI * 24))));
    return finish(engines, 0.7);
  },
  crate: () => finish(mix(0.4, [env(filter(noise(0.4, 179), 'low', (t) => 1800 - t * 3500), decay(0.09, 0.02)), 1.5], [metal(0.2, [340, 520], 0.05), 0.4]), 0.5),
  launch: () => finish(mix(0.6, [env(filter(noise(0.6, 181), 'band', (t) => 1400 - t * 1600, 1.2), decay(0.16, 0.01)), 2], [env(tone(0.5, (t) => 220 - t * 240), decay(0.12)), 0.6]), 0.6),
  respawn: () => {
    const sweep = env(tone(0.9, (t) => 220 + t * 900, 'saw'), (t) => Math.sin((Math.PI * t) / 0.9));
    const air = env(filter(noise(0.9, 191), 'band', (t) => 500 + t * 3000, 2), (t) => Math.sin((Math.PI * t) / 0.9));
    return finish(mix(1, [filter(sweep, 'low', 1800), 0.3], [air, 1.6]), 0.65);
  },
  laserCharge: () => {
    const rise = env(tone(1.2, (t) => 140 + 900 * (t / 1.2) ** 2, 'saw'), (t) => (t / 1.2) * (0.7 + 0.3 * Math.sin(t * TAU * (6 + t * 18))));
    return finish(filter(rise, 'low', 2600), 0.6);
  },
  laser: () => {
    const a = tone(1.7, 92, 'saw');
    const b = tone(1.7, 138.5, 'square');
    const sizzle = filter(noise(1.7, 193), 'band', 3600, 1.4);
    return finish(env(mix(1.7, [a, 0.7], [b, 0.3], [sizzle, 1.2]), (t) => Math.min(1, t / 0.05) * Math.min(1, (1.7 - t) / 0.2)), 0.65, 2);
  },
  siren: () => {
    const horn = tone(3.2, (t) => (Math.floor(t / 0.4) % 2 === 0 ? 466 : 349), 'saw');
    return finish(env(filter(filter(horn, 'low', 2100), 'high', 250), (t) => Math.min(1, t / 0.05) * Math.min(1, (3.2 - t) / 0.3)), 0.55, 1.5);
  },
  tick: () => finish(metal(0.07, [1900, 2850], 0.014), 0.35),
  zap: () => finish(mix(0.3, [filter(env(tone(0.3, (t) => 1500 * Math.exp(-t * 6) + 200, 'saw'), decay(0.1)), 'low', 3000), 0.7], [env(filter(noise(0.12, 103), 'high', 2500), decay(0.05)), 0.9]), 0.5),
  join: () => finish(mix(0.6, [metal(0.4, [659, 1318], 0.16), 0.6], [metal(0.45, [988, 1976], 0.18), 0.6, 0.11]), 0.55),
  padLeave: () => finish(mix(0.16, [env(tone(0.14, (t) => 420 * Math.exp(-t * 9) + 120), decay(0.04)), 0.7], [metal(0.12, [960, 1420], 0.025), 0.45]), 0.45),
  customize: () => {
    const snick = metal(0.09, [2150, 3240], 0.018);
    const chirp = env(tone(0.09, (t) => 740 + t * 2800), decay(0.028, 0.001));
    return finish(mix(0.15, [snick, 0.7], [chirp, 0.65, 0.02]), 0.55);
  },
  hangarPick: () => {
    const wrench = env(filter(noise(0.05, 229), 'band', 2600, 2.5), decay(0.012, 0.0005));
    const lock = metal(0.28, [587, 1175, 1760], 0.09);
    const ring = metal(0.48, [880, 1760], 0.16);
    return finish(mix(0.62, [wrench, 1.4], [lock, 0.75, 0.04], [ring, 0.65, 0.12]), 0.7);
  },
  flakFire: () => {
    const thump = env(tone(0.26, (t) => 115 * Math.exp(-t * 11) + 42), decay(0.075, 0.001));
    const breech = env(filter(noise(0.18, 233), 'band', 620, 0.8), decay(0.045, 0.001));
    const clink = metal(0.12, [1980, 3140], 0.028);
    return finish(mix(0.28, [thump, 1.3], [breech, 1.6], [clink, 0.35, 0.03]), 0.85, 1.5);
  },
  flakBurst: () => {
    const snap = env(filter(noise(0.07, 239), 'high', 1900), decay(0.014, 0.0004));
    const scatter = env(filter(noise(0.32, 241), 'band', (t) => 1900 - t * 2400, 0.85), decay(0.08, 0.002));
    return finish(mix(0.35, [snap, 1.1], [scatter, 1.5]), 0.82, 1.4);
  },
  novaPulse: () => {
    const sweep = env(tone(0.55, (t) => 420 * Math.exp(-t * 4.5) + 48, 'saw'), decay(0.18, 0.003));
    const shimmer = metal(0.55, [740, 1110, 1660], 0.14);
    const air = env(filter(noise(0.45, 251), 'band', 900, 0.7), decay(0.12, 0.005));
    return finish(mix(0.6, [filter(sweep, 'low', 1400), 0.9], [shimmer, 0.55], [air, 0.9]), 0.8, 1.3);
  },
  shieldFull: () => finish(mix(0.45, [metal(0.35, [659, 1318], 0.12), 0.65], [metal(0.4, [988, 1976], 0.15), 0.7, 0.08]), 0.55),
  intercept: () => finish(mix(0.18, [env(filter(noise(0.14, 257), 'band', 2800, 1.5), decay(0.03, 0.0008)), 1.4], [metal(0.12, [2400, 3900], 0.022), 0.5]), 0.6),
  graze: () => {
    const shape = (t: number) => Math.exp(-(((t - 0.075) / 0.038) ** 2));
    const whiz = env(filter(noise(0.18, 263), 'band', (t) => 750 + 3800 * shape(t), 1.4), shape);
    const tick = env(tone(0.12, (t) => 1600 - t * 6500), (t) => shape(t) * 0.45);
    return finish(mix(0.18, [whiz, 2.2], [tick, 0.6]), 0.62);
  },
  bombWarn: () => {
    const beep = (at: number, freq: number) => [env(tone(0.06, freq, 'square'), decay(0.018, 0.001)), 0.45, at] as [Buf, number, number];
    const latch = env(filter(noise(0.08, 269), 'band', 1800, 2), decay(0.018, 0.001));
    return finish(mix(0.22, beep(0, 1180), beep(0.075, 1520), [latch, 0.9, 0.01]), 0.58);
  },
  playerDown: () => {
    const turbine = env(tone(0.85, (t) => 560 * Math.exp(-t * 3.4) + 55, 'saw'), decay(0.28, 0.003));
    const crack = env(filter(noise(0.14, 271), 'high', 1600), decay(0.025, 0.0005));
    const boom = explosion(277, 1.8, 1.4);
    return finish(mix(1.4, [filter(turbine, 'low', 1800), 0.7], [crack, 1.2], [boom, 1.3, 0.06]), 0.94, 1.5);
  },
  revive: () => {
    const dock = env(tone(0.18, (t) => 180 * Math.exp(-t * 10) + 70), decay(0.05, 0.001));
    const spool = env(tone(0.55, (t) => 260 + t * 720, 'saw'), (t) => Math.sin((Math.PI * t) / 0.55));
    const chord = mix(0.6, [metal(0.55, [523, 1046], 0.2), 0.6], [metal(0.55, [784, 1568], 0.2), 0.6, 0.08]);
    return finish(mix(0.7, [dock, 0.9], [filter(spool, 'low', 1700), 0.35], [chord, 0.85, 0.08]), 0.72);
  },
  bossPhase: () => {
    const shear = env(filter(noise(0.45, 281), 'band', (t) => 2200 - t * 2800, 1.1), decay(0.14, 0.002));
    const horn = env(filter(tone(0.9, (t) => (t < 0.42 ? 311 : 277), 'saw'), 'low', 1400), decay(0.35, 0.01));
    return finish(mix(1.0, [shear, 1.3], [horn, 0.85, 0.08], [metal(0.6, [440, 712, 1180], 0.16), 0.6]), 0.78, 1.3);
  },
  bossDown: () => {
    const blast = explosion(283, 3.2, 3.6);
    const secondary = explosion(293, 2.0, 2.4);
    const groan = env(filter(tone(1.6, (t) => 140 - t * 48, 'saw'), 'low', 500), decay(0.65, 0.03));
    return finish(mix(3.8, [blast, 1.1], [secondary, 0.85, 0.38], [groan, 0.7, 0.12]), 0.96, 1.5);
  },
  perfectWave: () => finish(mix(0.8, [metal(0.5, [523, 1046], 0.16), 0.5], [metal(0.5, [659, 1318], 0.16), 0.55, 0.07], [metal(0.55, [784, 1568], 0.2), 0.6, 0.14], [metal(0.65, [1046, 2092], 0.24), 0.65, 0.22]), 0.65),
  achievement: () => finish(mix(0.9, [metal(0.5, [784, 1568], 0.18), 0.55], [metal(0.5, [988, 1976], 0.18), 0.6, 0.08], [metal(0.7, [1175, 2350], 0.24), 0.65, 0.16], [metal(0.8, [1568, 3136], 0.28), 0.7, 0.24]), 0.7),
  fanfare: () => brass([[392, 0, 0.16], [392, 0.2, 0.16], [392, 0.4, 0.16], [523, 0.62, 0.5], [659, 1.18, 0.24], [784, 1.46, 1.1], [523, 1.46, 1.1], [392, 1.46, 1.1]], 2.8),
  defeat: () => brass([[392, 0, 0.45], [370, 0.5, 0.45], [349, 1, 0.45], [294, 1.55, 1.3], [147, 1.55, 1.3]], 3.1),
} satisfies Record<string, () => Float32Array>;

export const LOOPS = {
  prop: () => propLoop(197),
  jet: () => jetLoop(199),
  heli: () => heliLoop(211),
  blimp: () => blimpLoop(223),
  wind: () => windLoop(227),
} satisfies Record<string, () => Float32Array>;

export type SoundName = keyof typeof SOUNDS;
export type LoopName = keyof typeof LOOPS;
