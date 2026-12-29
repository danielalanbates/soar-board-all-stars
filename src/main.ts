// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
import { createPlatform } from '#platform';
import { App } from './app/app.ts';
import { Audio } from './audio/audio.ts';
import { loadWithBackup } from './core/campaign.ts';
import { InputManager } from './input/manager.ts';
import { Renderer } from './render/renderer.ts';

const STORE = 'soar-board-all-stars';

async function start(): Promise<void> {
  const el = document.getElementById('game') as HTMLCanvasElement;
  const platform = createPlatform();
  const input = new InputManager();
  const renderer = new Renderer(el);
  const audio = new Audio();

  const BACKUP = `${STORE}-backup`;
  const readLocal = (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const persist = (text: string): void => {
    if (platform) void platform.save(text);
    else {
      try {
        // Keep the previous good save as a backup before overwriting.
        const prev = localStorage.getItem(STORE);
        if (prev) localStorage.setItem(BACKUP, prev);
        localStorage.setItem(STORE, text);
      } catch {
        // Private windows can refuse storage; the game still plays.
      }
    }
  };

  const app = new App(input, renderer, audio, platform, persist);
  app.setCampaign(platform ? loadWithBackup(await platform.load(), null) : loadWithBackup(readLocal(STORE), readLocal(BACKUP)));

  window.addEventListener('resize', () => renderer.resize());
  window.addEventListener('keydown', (e) => {
    audio.unlock();
    if (input.keyDown(e.code, e.repeat) || e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => input.keyUp(e.code));
  window.addEventListener('blur', () => input.releaseAll());
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      app.pause();
      audio.suspend();
    } else audio.resume();
  });

  if (platform) {
    // On the console every contact arrives through the SDK, fingers included.
    const fingers = new Set<number>();
    platform.onContacts((contacts) => {
      const ratio = window.devicePixelRatio || 1;
      const pieces = [];
      const seen = new Set<number>();
      for (const c of contacts) {
        const at = renderer.toGame(c.x / ratio, c.y / ratio);
        if (c.glyph > 0) {
          if (!c.ended) pieces.push({ id: c.id, x: at.x, y: at.y, angle: c.angle, glyph: c.glyph });
          continue;
        }
        const key = `board:${c.id}`;
        if (c.ended) continue;
        seen.add(c.id);
        if (fingers.has(c.id)) input.pointerMove(key, at.x, at.y);
        else {
          fingers.add(c.id);
          audio.unlock();
          input.pointerDown(key, at.x, at.y);
        }
      }
      for (const id of [...fingers]) {
        if (!seen.has(id)) {
          fingers.delete(id);
          input.pointerUp(`board:${id}`);
        }
      }
      input.setPieces(pieces);
    });
    platform.onPause(() => {
      app.systemPause();
      input.setPieces([]);
      input.releaseAll();
    });
    platform.onResume(() => app.systemResume());
    platform.onPauseResult((r) => app.pauseResult(r));
    audio.unlock();
  } else {
    el.addEventListener('pointerdown', (e) => {
      audio.unlock();
      const at = renderer.toGame(e.clientX, e.clientY);
      if (e.pointerType === 'mouse') input.mouseDown(at.x, at.y, e.button);
      else {
        el.setPointerCapture(e.pointerId);
        input.pointerDown(`p${e.pointerId}`, at.x, at.y);
      }
    });
    el.addEventListener('pointermove', (e) => {
      const at = renderer.toGame(e.clientX, e.clientY);
      if (e.pointerType === 'mouse') input.mouseMove(at.x, at.y);
      else input.pointerMove(`p${e.pointerId}`, at.x, at.y);
    });
    const up = (e: PointerEvent) => input.pointerUp(`p${e.pointerId}`);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        input.wheel(Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY);
      },
      { passive: false },
    );
  }

  const query = new URLSearchParams(location.search);
  const demo = Number(query.get('demo'));
  if (demo > 0) app.demo(demo, Number(query.get('level') ?? 1) - 1);
  const challenge = Number(query.get('challenge'));
  if (challenge > 0) app.startChallenge(challenge);
  if (query.get('boss') === '1') app.debugSkipToBoss();
  (window as unknown as { soar: unknown }).soar = { app, input };

  let last = performance.now();
  let crashed = false;
  const tick = (now: number) => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (!crashed) {
      try {
        app.frame(dt);
      } catch {
        crashed = true;
        app.setCrashNotice('Something went wrong — your saved progress is safe.');
        app.pause();
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

void start().catch(() => {
  document.body.innerHTML = '<main style="font-family:sans-serif;color:#e8f0ff;background:#0a1428;height:100vh;display:flex;align-items:center;justify-content:center;text-align:center;padding:2rem"><p>Sorry — Soar needs a canvas to fly.<br>Try a current browser with hardware acceleration on.</p></main>';
});
