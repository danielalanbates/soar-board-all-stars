// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LOOPS, SOUNDS } from '../src/audio/synth.ts';

const stats = (x: Float32Array) => {
  let peak = 0;
  let sum = 0;
  for (const v of x) {
    assert.ok(Number.isFinite(v));
    peak = Math.max(peak, Math.abs(v));
    sum += v * v;
  }
  return { peak, rms: Math.sqrt(sum / x.length) };
};

test('every effect is audible and never clips', () => {
  for (const [name, make] of Object.entries(SOUNDS)) {
    const { peak, rms } = stats(make());
    assert.ok(peak > 0.2 && peak <= 1, `${name} peak ${peak}`);
    assert.ok(rms > 0.01, `${name} is nearly silent`);
  }
});

test('engine loops join without a click', () => {
  for (const [name, make] of Object.entries(LOOPS)) {
    const x = make();
    let typical = 0;
    for (let i = 1; i < x.length; i++) typical = Math.max(typical, Math.abs(x[i] - x[i - 1]));
    assert.ok(Math.abs(x[0] - x[x.length - 1]) <= typical, `${name} jumps at the loop point`);
    assert.ok(stats(x).rms > 0.01, `${name} is nearly silent`);
  }
});
