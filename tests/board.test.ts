// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Saving on the console, with the console SDK replaced by a stand-in.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const state = { calls: [] as string[], stored: '', failLoad: false };
(globalThis as unknown as { sdkState: typeof state }).sdkState = state;
const sdk = `
const s = globalThis.sdkState;
export const BoardContactPhase = { Ended: 'ended', Canceled: 'canceled' };
export const Board = {
  isOnDevice: true,
  application: { quit() { s.calls.push('quit'); } },
  save: {
    async list() { return [{ id: 'a', updatedAt: 1 }]; },
    async load() { if (s.failLoad) throw new Error('unreadable'); return new TextEncoder().encode(s.stored); },
    async update(id, name, data) { await new Promise((r) => setTimeout(r, 10)); s.calls.push('update'); s.stored = new TextDecoder().decode(data); },
    async create() { s.calls.push('create'); },
  },
};`;
registerHooks({
  resolve(spec, context, next) {
    if (spec === '@board.fun/web-sdk') return { url: 'data:text/javascript,' + encodeURIComponent(sdk), shortCircuit: true };
    return next(spec, context);
  },
});
const { createPlatform } = await import('../src/input/platform-board.ts');

test('quitting waits for the save that is still being written', async () => {
  const platform = createPlatform()!;
  void platform.save('progress');
  platform.quit();
  await new Promise((r) => setTimeout(r, 60));
  assert.deepEqual(state.calls, ['update', 'quit']);
});

test('progress that could not be read is never written over', async () => {
  Object.assign(state, { calls: [], stored: 'keep me', failLoad: true });
  const platform = createPlatform()!;
  const warn = console.warn;
  console.warn = () => {};
  try {
    assert.equal(await platform.load(), null);
  } finally {
    console.warn = warn;
  }
  await platform.save('a fresh campaign');
  assert.equal(platform.loadFailed(), true);
  assert.equal(state.stored, 'keep me');
});
