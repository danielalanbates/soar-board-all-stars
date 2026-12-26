// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { form, MUSIC_RATE, parseBar, renderSong, SONGS } from '../src/audio/music.ts';
import type { TrackName } from '../src/audio/music.ts';
import { LOOPS, SOUNDS } from '../src/audio/synth.ts';
import { LEVELS } from '../src/core/levels.ts';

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

test('every bar of music is full', () => {
  for (const [name, song] of Object.entries(SONGS)) {
    for (const bar of form(song)) {
      const beats = parseBar(bar.melody);
      assert.equal(beats.reduce((n, b) => n + b.length, 0), 16, `${name} ${bar.melody}`);
      assert.ok(beats.every((b) => b.degree === null || Number.isFinite(b.degree)), `${name} ${bar.melody}`);
    }
    for (const line of [song.kick, song.snare, song.hat, song.bass, song.arp || '.'.repeat(16)]) assert.equal(line.length, 16, name);
    assert.equal(song.chords.length, 8, name);
  }
});

test('every mission has a tune that loops cleanly without clipping', () => {
  for (const level of LEVELS) assert.ok(level.theme in SONGS, level.theme);
  for (const name of Object.keys(SONGS) as TrackName[]) {
    const x = renderSong(name);
    const { peak, rms } = stats(x);
    assert.ok(x.length / MUSIC_RATE > 20, `${name} repeats too soon`);
    assert.ok(peak > 0.5 && peak <= 1, `${name} peak ${peak}`);
    assert.ok(rms > 0.08, `${name} is too quiet`);
    let typical = 0;
    for (let i = 1; i < x.length; i++) typical = Math.max(typical, Math.abs(x[i] - x[i - 1]));
    assert.ok(Math.abs(x[0] - x[x.length - 1]) <= typical, `${name} jumps at the loop point`);
  }
});
