// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Console build: Piece tracking, saves and the system pause menu through the Board Web SDK.
import { Board, BoardContactPhase } from '@board.fun/web-sdk';
import type { Platform } from './platform.ts';

const GAME_NAME = 'Soar Board All Stars';
const VERSION = '1.0.0';

export function createPlatform(): Platform | null {
  if (!Board.isOnDevice) return null;
  const started = Date.now();
  let saving = Promise.resolve();

  return {
    onContacts(cb) {
      Board.input.subscribe((contacts) => {
        cb(contacts.map((c) => ({
          id: c.contactId,
          x: c.x,
          y: c.y,
          angle: c.orientation,
          glyph: c.glyphId,
          ended: c.phase === BoardContactPhase.Ended || c.phase === BoardContactPhase.Canceled,
        })));
      });
    },
    setPauseMenu(volume) {
      try {
        Board.pause.setContext({
          gameName: GAME_NAME,
          customButtons: [{ id: 'restart', title: 'Restart Mission', icon: 'circular_arrow' }],
          audioTracks: [{ id: 'sound', name: 'Sound', value: Math.round(volume * 100) }],
        });
      } catch (err) {
        console.warn('pause menu unavailable', err);
      }
    },
    onPauseResult(cb) {
      Board.pause.onResult((r) => {
        const track = r.audioTracks?.find((t) => t.id === 'sound');
        cb({ action: r.action, button: r.customButtonId, volume: track ? track.value / 100 : undefined });
      });
    },
    onPause(cb) {
      Board.application.onPause(cb);
    },
    onResume(cb) {
      Board.application.onResume(cb);
    },
    async load() {
      try {
        const saves = await Board.save.list();
        if (!saves.length) return null;
        const newest = saves.reduce((a, b) => (b.updatedAt > a.updatedAt ? b : a));
        return new TextDecoder().decode(await Board.save.load(newest.id));
      } catch (err) {
        console.warn('load failed', err);
        return null;
      }
    },
    save(text) {
      // Writes are queued so two quick saves never create two slots.
      saving = saving.then(async () => {
        try {
          const data = new TextEncoder().encode(text);
          const saves = await Board.save.list();
          if (saves.length) await Board.save.update(saves[0].id, 'Squadron progress', data, Date.now() - started, VERSION);
          else await Board.save.create('Squadron progress', data, Date.now() - started, VERSION);
        } catch (err) {
          console.warn('save failed', err);
        }
      });
      return saving;
    },
    quit() {
      Board.application.quit();
    },
  };
}
