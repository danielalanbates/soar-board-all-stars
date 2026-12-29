// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// The small slice of console services the game needs. The browser build has none.

export interface PlatformContact {
  id: number;
  /** Display pixels. */
  x: number;
  y: number;
  /** Degrees. */
  angle: number;
  /** 0 for a finger, otherwise the Piece type. */
  glyph: number;
  ended: boolean;
}

export interface PlatformPauseResult {
  action: string;
  button?: string;
  volume?: number;
}

export interface Platform {
  onContacts(cb: (contacts: PlatformContact[]) => void): void;
  setPauseMenu(volume: number): void;
  onPauseResult(cb: (r: PlatformPauseResult) => void): void;
  onPause(cb: () => void): void;
  onResume(cb: () => void): void;
  load(): Promise<string | null>;
  /** True when stored progress exists or may exist but could not be read. Nothing is written then. */
  loadFailed(): boolean;
  save(text: string): Promise<void>;
  quit(): void;
  /** Toggle fullscreen where the host allows it (web only). */
  fullscreen?(): void;
}
