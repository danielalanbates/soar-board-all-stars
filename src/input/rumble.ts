// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Gamepad rumble for browser play. Returns false when no pad answers.

export function pulse(slot: number, intensity: number, ms: number): boolean {
  try {
    const nav = (globalThis as { navigator?: Navigator }).navigator;
    const pad = nav?.getGamepads?.()[slot] as (Gamepad & {
      vibrationActuator?: { playEffect?: (type: string, params: object) => Promise<unknown> };
    }) | undefined;
    if (!pad?.vibrationActuator?.playEffect) return false;
    void pad.vibrationActuator.playEffect('dual-rumble', {
      duration: ms,
      weakMagnitude: Math.max(0, Math.min(1, intensity)),
      strongMagnitude: Math.max(0, Math.min(1, intensity * 0.6)),
    });
    return true;
  } catch {
    return false;
  }
}
