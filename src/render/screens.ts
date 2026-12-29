// Copyright (c) 2026 Daniel Bates / Bates LLC. All rights reserved.
// Menus and the screens between missions.
import { H, PLAYER_COLORS, PLAYER_NAMES, VERSION, W } from '../core/const.ts';
import { LEVELS, dailySeed } from '../core/levels.ts';
import { ACHIEVEMENTS, AIRFRAMES, CRESTS, LIVERIES, PILOT_RANKS, pilotLevel } from '../core/campaign.ts';
import { shipDps, upgradeCount, UPGRADES } from '../core/upgrades.ts';
import type { Ship } from '../core/types.ts';
import type { View, Widget } from '../app/view.ts';
import { chamfer, disc, fillStroke, linear, poly, radial, text } from './draw.ts';
import type { Ctx } from './draw.ts';
import { CREST_COLORS, paintBadge } from './sprites.ts';
import type { Art, Sprite } from './sprites.ts';

/** Failed-screen coaching keyed to the damage-cause tally. */
const TIP_FOR: Record<string, string> = {
  mine: 'Shoot mines early — chained blasts caused most of the damage.',
  missile: 'Missiles can be shot down. Heavy rounds punch through tracers too.',
  laser: 'Lasers telegraph first. When the line lights, move sideways.',
  boss: 'Armour shrugs off collisions at rank 3+. Keep distance from the hull.',
  bomb: 'Enemy bombs hurt in a wide ring. Back away or shoot them down.',
  collision: 'Rank 3 armour shrugs collisions. Give big ships room.',
  orb: 'Orbs drift slowly — weave through them instead of racing.',
};

const LETTERS: number[][][] = [
  // S
  [[22, 0, 100, 0, 92, 28, 34, 28, 28, 34, 28, 52, 34, 58, 78, 58, 100, 80, 100, 118, 78, 140, 0, 140, 8, 112, 66, 112, 72, 106, 72, 92, 66, 86, 22, 86, 0, 64, 0, 22]],
  // O
  [[22, 0, 78, 0, 100, 22, 100, 118, 78, 140, 22, 140, 0, 118, 0, 22], [34, 28, 28, 34, 28, 106, 34, 112, 66, 112, 72, 106, 72, 34, 66, 28]],
  // A, shaped like the arrow itself
  [[50, -16, 106, 140, 75, 140, 65, 110, 35, 110, 25, 140, -6, 140], [50, 48, 59, 84, 41, 84]],
  // R
  [[0, 0, 78, 0, 100, 22, 100, 64, 80, 84, 104, 140, 72, 140, 53, 88, 28, 88, 28, 140, 0, 140], [28, 28, 28, 60, 66, 60, 72, 54, 72, 34, 66, 28]],
];

function logo(g: Ctx, cx: number, top: number, scale: number): void {
  const gap = 34;
  const width = 4 * 100 + 3 * gap;
  g.save();
  g.translate(cx - (width / 2) * scale, top);
  g.scale(scale, scale);
  g.transform(1, 0, -0.14, 1, 14, 0);
  LETTERS.forEach((paths, i) => {
    const trace = (dx: number, dy: number) => {
      g.beginPath();
      for (const p of paths) {
        g.moveTo(p[0] + dx + i * (100 + gap), p[1] + dy);
        for (let k = 2; k < p.length; k += 2) g.lineTo(p[k] + dx + i * (100 + gap), p[k + 1] + dy);
        g.closePath();
      }
    };
    trace(8, 10);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fill('evenodd');
    trace(0, 0);
    g.fillStyle = linear(g, 0, 0, 0, 140, [[0, '#ffffff'], [0.45, '#ffe08a'], [0.52, '#ff9d2e'], [1, '#d8362c']]);
    g.fill('evenodd');
    g.strokeStyle = '#1a0d14';
    g.lineWidth = 4;
    g.stroke();
  });
  g.restore();
  const y = top + 176 * scale;
  g.fillStyle = 'rgba(6,12,28,0.75)';
  chamfer(g, cx - 330, y - 30, 660, 60, 18);
  g.fill();
  text(g, 'BOARD ALL STARS', cx, y + 2, 46, '#e8f4ff', 'center', 900, 14);
}

function drawSprite(g: Ctx, s: Sprite, x: number, y: number, angle = 0, scale = 1): void {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.drawImage(s.img, (-s.w / 2) * scale, (-s.h / 2) * scale, s.w * scale, s.h * scale);
  g.restore();
}

export function widget(g: Ctx, w: Widget, focused: number[]): void {
  g.save();
  if (w.dimmed) g.globalAlpha = 0.35;
  if (w.style === 'pad') {
    const cx = w.x + w.w / 2;
    const cy = w.y + w.h / 2;
    const color = PLAYER_COLORS[w.owner ?? 0];
    disc(g, cx, cy, w.w / 2, 'rgba(6,12,26,0.62)');
    g.strokeStyle = color;
    g.lineWidth = w.selected ? 10 : 4;
    g.stroke();
    g.setLineDash([18, 14]);
    g.beginPath();
    g.arc(cx, cy, w.w / 2 - 24, 0, Math.PI * 2);
    g.lineWidth = 3;
    g.stroke();
    g.setLineDash([]);
    if (!w.selected) text(g, w.label, cx, cy, 120, color, 'center', 900);
    text(g, w.sub ?? '', cx, w.y + w.h + 34, 30, w.selected ? color : '#c6d6f0', 'center', 800, 2);
  } else if (w.style === 'card') {
    const color = PLAYER_COLORS[w.owner ?? 0];
    chamfer(g, w.x, w.y, w.w, w.h, 22);
    fillStroke(g, w.selected ? 'rgba(40,60,100,0.95)' : 'rgba(9,16,34,0.9)', w.selected ? '#ffffff' : color, w.selected ? 5 : 2.5);
    if (w.upgrade) {
      paintBadge(g, w.upgrade, w.x + 56, w.y + w.h / 2, 1.25);
      text(g, w.label.toUpperCase(), w.x + 108, w.y + 40, 30, '#ffffff', 'left', 900, 1);
      text(g, w.sub ?? '', w.x + 108, w.y + 76, 21, '#a9c0e4', 'left', 600);
      const max = UPGRADES[w.upgrade].max;
      for (let i = 0; i < max; i++) {
        g.fillStyle = i < (w.level ?? 0) ? color : i === (w.level ?? 0) ? '#ffffff' : 'rgba(255,255,255,0.16)';
        g.fillRect(w.x + 108 + i * 30, w.y + w.h - 34, 24, 10);
      }
    }
  } else if (w.style === 'chip') {
    const color = PLAYER_COLORS[w.owner ?? 0];
    chamfer(g, w.x, w.y, w.w, w.h, 12);
    fillStroke(g, 'rgba(9,18,38,0.92)', color, 2);
    text(g, w.label.toUpperCase(), w.x + w.w / 2, w.y + w.h / 2 + 1, 18, '#ffffff', 'center', 800, 1);
  } else if (w.style !== 'ghost') {
    const primary = w.style === 'primary';
    chamfer(g, w.x, w.y, w.w, w.h, Math.min(24, w.h / 3));
    fillStroke(
      g,
      primary ? linear(g, 0, w.y, 0, w.y + w.h, [[0, '#ffb13b'], [1, '#d8481f']]) : 'rgba(9,18,38,0.88)',
      primary ? '#fff0c8' : '#6f94c9', 2.5,
    );
    const size = w.style === 'small' ? 28 : 40;
    text(g, w.label.toUpperCase(), w.x + w.w / 2, w.y + w.h / 2 - (w.sub ? 11 : -2), size, '#ffffff', 'center', 900, 3);
    if (w.sub) text(g, w.sub, w.x + w.w / 2, w.y + w.h / 2 + 24, 21, primary ? '#ffeecb' : '#9fb6dc', 'center', 600);
  }
  focused.forEach((slot, i) => {
    g.globalAlpha = 1;
    const m = 10 + i * 7;
    g.strokeStyle = PLAYER_COLORS[slot];
    g.lineWidth = 4;
    if (w.style === 'pad') {
      g.beginPath();
      g.arc(w.x + w.w / 2, w.y + w.h / 2, w.w / 2 + m, 0, Math.PI * 2);
    } else chamfer(g, w.x - m, w.y - m, w.w + m * 2, w.h + m * 2, 26);
    g.stroke();
  });
  g.restore();
}

function shade(g: Ctx, alpha: number): void {
  g.fillStyle = `rgba(4,8,20,${alpha})`;
  g.fillRect(0, 0, W, H);
}

function header(g: Ctx, title: string, sub: string): void {
  text(g, title, W / 2, 110, 84, '#ffffff', 'center', 900, 8);
  g.fillStyle = '#ffb13b';
  poly(g, [W / 2 - 190, 164, W / 2 + 190, 164, W / 2 + 176, 172, W / 2 - 176, 172]);
  g.fill();
  if (sub) text(g, sub, W / 2, 208, 32, '#bcd0f0', 'center', 600, 1);
}

const accuracy = (s: { shotsFired: number; hitsLanded: number }): number =>
  s.shotsFired > 0 ? Math.round((100 * s.hitsLanded) / s.shotsFired) : 0;

/** Earned bond title reflecting how a pilot flew their personalized plane. */
function bondTitle(s: Ship, isTopScorer: boolean): string {
  if (s.deaths === 0 && s.kills >= 12) return 'UNBROKEN';
  if (s.revivesGiven > 0) return 'WING SAVIOR';
  if (s.shotsFired >= 20 && s.hitsLanded / s.shotsFired >= 0.55) return 'DEADSHOT';
  if (s.cratesTaken >= 5) return 'CRATE MAGNET';
  if (isTopScorer && s.bossDmg > 0) return 'BOSS SLAYER';
  const l = s.loadout;
  if (l.armor * 2 + l.shield >= 6) return 'IRONCLAD';
  if (l.missiles + l.beam + l.flak + l.tesla >= 4) return 'HEAVY ARMS';
  return 'SKYBOUND';
}

function footer(g: Ctx): void {
  text(g, 'Copyright 2026 Daniel Bates / Bates LLC. All rights reserved.', W / 2, H - 26, 20, 'rgba(210,225,250,0.7)', 'center', 600, 1);
}

export function drawScreen(g: Ctx, v: View, art: Art): void {
  const t = v.time;
  const pilotName = (slot: number): string => (v.campaign.arrows[slot]?.callsign || PLAYER_NAMES[slot] || 'Pilot');
  switch (v.screen) {
    case 'title': {
      shade(g, 0.3);
      logo(g, W / 2, 130, 1.35);
      text(g, `Daily Patrol seed ${dailySeed()} — same skies for everyone today`, W / 2, 418, 20, 'rgba(201,218,245,0.75)', 'center', 600, 1);
      if (!v.flashWarn) {
        for (let i = 0; i < 4; i++) {
          const arrow = v.campaign.arrows[i];
          const sx = W / 2 + (i - 1.5) * 220;
          const sy = 504 + Math.sin(t * 2 + i) * 12;
          drawSprite(g, art.ship(i, arrow.loadout, arrow), sx, sy, 0, 0.98);
          text(g, pilotName(i).toUpperCase(), sx, 558, 17, PLAYER_COLORS[i], 'center', 800, 1);
        }
        const c = v.campaign;
        const cleared = c.grades.filter((gr) => gr > 0).length;
        const doneCount = cleared + c.codex.seen.length + c.achievements.length;
        const bits: string[] = [];
        if (doneCount > 0) bits.push(`${Math.round((100 * doneCount) / (LEVELS.length + 11 + ACHIEVEMENTS.length))}% complete`);
        if (c.streakDays >= 2) bits.push(`${c.streakDays}-day streak`);
        if (c.weekMissions > 0) bits.push(`This week: ${c.weekMissions} mission${c.weekMissions === 1 ? '' : 's'}`);
        if (c.lastSession) bits.push(`Last flight: Mission ${c.lastSession.level + 1}, ${c.lastSession.score.toLocaleString('en-US')}`);
        if (bits.length) text(g, bits.join('  ·  '), W / 2, 582, 20, '#c9daf5', 'center', 600, 2);
      }
      if (v.notice) text(g, v.notice, W / 2, 990, 28, '#ffc86a', 'center', 700, 3);
      if (v.flashWarn) {
        text(g, 'Soar has flashing explosions and strobing alerts.', W / 2, 520, 28, '#ffc86a', 'center', 700, 3);
        text(g, 'Press Got it to keep them. Calm FX is on the Comfort settings page.', W / 2, 562, 24, '#c9daf5', 'center', 600);
      }
      if (v.sessionLong) text(g, 'You have been flying a while — a break does wonders.', W / 2, 990, 24, 'rgba(210,225,250,0.8)', 'center', 600, 2);
      if (v.onBoard && v.seats.length === 0) {
        g.save();
        g.globalAlpha = 0.6 + Math.sin(t * 3) * 0.3;
        text(g, 'Set your arrow on a pad to fly', W / 2, 660, 32, '#ffffff', 'center', 800, 3);
        g.restore();
      }
      text(g, `SOAR v${VERSION}`, W / 2, H - 58, 20, 'rgba(210,225,250,0.7)', 'center', 600, 2);
      if (v.campaign.lastSavedAt > 0) text(g, `Saved ${new Date(v.campaign.lastSavedAt).toLocaleString()}`, W / 2, H - 30, 16, 'rgba(210,225,250,0.5)', 'center', 600, 1);
      footer(g);
      break;
    }
    case 'settings':
      shade(g, 0.6);
      header(g, 'SETTINGS', '');
      text(g, 'All saves, settings and scores stay on this device. No accounts, no uploads.', W / 2, 1038, 20, 'rgba(210,225,250,0.65)', 'center', 600, 1);
      text(g, `VOLUME  ${Math.round(v.campaign.settings.volume * 100)}`, W / 2, 400, 44, '#ffffff', 'center', 800, 4);
      g.fillStyle = 'rgba(255,255,255,0.15)';
      g.fillRect(W / 2 - 250, 440, 500, 14);
      g.fillStyle = '#ffb13b';
      g.fillRect(W / 2 - 250, 440, 500 * v.campaign.settings.volume, 14);
      break;
    case 'lobby': {
      shade(g, 0.42);
      const level = LEVELS[v.campaign.level];
      header(g, 'CHOOSE YOUR ARROW', `Mission ${v.campaign.level + 1} of ${LEVELS.length}: ${level.name}`);
      text(
        g,
        v.onBoard ? 'Set your arrow on a numbered pad. Turn it to aim.'
          : 'Tap or click a pad.  Keyboard: Space (WASD) or Enter (arrow keys).  Gamepad: A.',
        W / 2, 262, 28, '#ffffff', 'center', 600,
      );
      if (!v.onBoard) text(g, 'Mouse: move to fly, scroll to aim, right-click to drop a bomb. Guns fire on their own.', W / 2, 304, 26, '#ffffff', 'center', 600);
      if (v.seats.length > 0 && v.seats.length < 3) text(g, 'Tap buttons under your pad to customize your jet — or Launch anytime.', W / 2, 824, 24, '#c9daf5', 'center', 600, 1);
      if (v.seats.length >= 3) text(g, 'Varied builds win: guns, armour and support cover each other.', W / 2, 824, 24, '#ffd27a', 'center', 700, 2);
      if (v.notice) text(g, v.notice, W / 2, 982, 26, '#ffc86a', 'center', 700, 3);
      break;
    }
    case 'intro': {
      shade(g, 0.35);
      const level = LEVELS[v.world?.levelIndex ?? 0];
      const slide = Math.max(0, 1 - v.screenTime * 2.5);
      text(g, `MISSION ${(v.world?.levelIndex ?? 0) + 1}`, W / 2 - slide * 900, 420, 44, '#ffc86a', 'center', 900, 16);
      text(g, level.name.toUpperCase(), W / 2 + slide * 900, 510, 110, '#ffffff', 'center', 900, 10);
      if (v.screenTime < 3.4) text(g, String(Math.ceil(3.4 - v.screenTime)), W / 2, 330, 72, '#ffc86a', 'center', 900, 4);
      text(g, level.subtitle, W / 2, 600, 36, '#c9daf5', 'center', 600);
      text(g, 'Fly over crates to upgrade your ship. Lift and reset your arrow, or tap your bomb, to clear the sky.', W / 2, 690, 27, '#ffffff', 'center', 600);
      if (level.parScore) text(g, `Gold ${Math.round(level.parScore * 1.2).toLocaleString('en-US')} pts · par ${level.parScore.toLocaleString('en-US')}`, W / 2, 650, 26, '#ffd27a', 'center', 700, 2);
      const BOSS_TIP: Record<string, string> = {
        zeppelin: 'IRON ZEPPELIN — break the engines, then the guns.',
        colossus: 'COLOSSUS — dodge the fan, hug the bay doors.',
        carrier: 'HIVE CARRIER — jam a bay by hitting it, then strike.',
        aces: 'TWIN FANGS — one falls, the other rages.',
        leviathan: 'LEVIATHAN — kill the pods to silence the lasers.',
      };
      text(g, BOSS_TIP[level.boss] ?? '', W / 2, 760, 30, '#ffb13b', 'center', 800, 3);
      if (v.world) {
        const roster = v.world.ships.map((s) => `${pilotName(s.slot).toUpperCase()} (${AIRFRAMES[v.campaign.arrows[s.slot]?.frame ?? 0]})`).join('  ·  ');
        if (roster) text(g, roster, W / 2, 814, 24, '#9fe8b0', 'center', 700, 2);
        const power = Math.round((v.world.ships.reduce((n, s) => n + upgradeCount(s.loadout), 0) / Math.max(1, v.world.ships.length)) * 3.5);
        if (power > 0) text(g, `Squad power +${power}% boss hull`, W / 2, 854, 24, '#c9daf5', 'center', 600, 2);
      }
      break;
    }
    case 'paused':
      shade(g, 0.66);
      header(g, 'PAUSED', '');
      if (v.world) text(g, `SOAR v${VERSION} · seed ${v.world.seed}`, W / 2, 930, 22, 'rgba(210,225,250,0.7)', 'center', 600, 2);
      text(g, 'Aim backwards? Controls page: Invert Aim.', W / 2, 975, 22, 'rgba(210,225,250,0.55)', 'center', 600, 1);
      break;
    case 'failed':
      shade(g, 0.72);
      header(g, 'SQUADRON DOWN', 'Your upgrades stay with your arrows. Go again.');
      if (v.world?.boss && !v.world.boss.dying) {
        text(g, `${v.world.boss.name} still flying at ${Math.round(v.world.bossFraction * 100)}%`, W / 2, 330, 30, '#ff9a8a', 'center', 800, 3);
      }
      if (v.world) {
        text(g, `Reached wave ${v.world.waveNumber()} · Survived ${Math.floor(v.world.time)}s`, W / 2, 386, 28, '#c9daf5', 'center', 600, 2);
        const tally = new Map<string, number>();
        for (const s of v.world.ships) for (const c of s.causes) tally.set(c, (tally.get(c) ?? 0) + 1);
        const top = [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
        if (top.length) text(g, top.map(([k, n]) => `${k} x${n}`).join('  ·  '), W / 2, 436, 26, '#ff9a8a', 'center', 700, 2);
        const worst = top[0]?.[0];
        const tip = worst ? (TIP_FOR[worst.toLowerCase()] ?? `Watch the ${worst.toLowerCase()}s — they caused most of the damage.`) : '';
        if (tip) text(g, `Tip: ${tip}`, W / 2, 486, 24, '#ffd27a', 'center', 600, 2);
        text(g, `Seed ${v.world.seed}`, W / 2, 1000, 18, 'rgba(210,225,250,0.55)', 'center', 600, 1);
      }
      break;
    case 'hangar': {
      shade(g, 0.74);
      const done = v.world?.levelIndex ?? 0;
      header(g, 'MISSION COMPLETE', `${LEVELS[done].name} is clear. Each pilot picks one upgrade.`);
      if (v.hangarCountdown !== undefined) {
        text(g, `NEXT MISSION IN ${Math.ceil(v.hangarCountdown)}`, W / 2, 252, 30, '#ffc86a', 'center', 900, 4);
      }
      const ships = v.world?.ships ?? [];
      const topSlot = [...ships].sort((a, b) => b.score - a.score)[0]?.slot ?? -1;
      ships.forEach((s, i) => {
        const cx = (W / ships.length) * (i + 0.5);
        const arrow = v.campaign.arrows[s.slot];
        drawSprite(g, art.ship(s.slot, arrow.loadout, arrow), cx - 150, 290, 0, 0.66);
        text(g, `${pilotName(s.slot).toUpperCase()} ${s.slot + 1}`, cx - 90, 274, 34, PLAYER_COLORS[s.slot], 'left', 900, 3);
        const frameName = AIRFRAMES[arrow?.frame ?? 0] ?? 'Interceptor';
        const liveryName = LIVERIES[arrow?.livery ?? 0] ?? 'Classic';
        const title = bondTitle(s, s.slot === topSlot);
        text(g, `${frameName.toUpperCase()} · ${liveryName.toUpperCase()} · ${title}`, cx - 90, 298, 17, '#ffd27a', 'left', 800, 1);
        text(g, `${s.score.toLocaleString('en-US')} pts   ${s.kills} down   ${accuracy(s)}% acc   ${shipDps(s.loadout)} dps`, cx - 90, 322, 22, '#cddcf4', 'left', 600);
        if (!v.widgets.some((w) => w.style === 'card' && w.owner === s.slot)) {
          text(g, 'FULLY UPGRADED', cx, 615, 40, PLAYER_COLORS[s.slot], 'center', 900, 4);
        }
      });
      break;
    }
    case 'victory': {
      shade(g, 0.55);
      logo(g, W / 2, 90, 0.85);
      text(g, 'THE SKY IS YOURS', W / 2, 390, 68, '#ffffff', 'center', 900, 10);
      const ships = [...(v.world?.ships ?? [])].sort((a, b) => b.score - a.score);
      const bossTotal = ships.reduce((n, s) => n + s.bossDmg, 0);
      ships.forEach((s, i) => {
        const y = 480 + i * 80;
        const arrow = v.campaign.arrows[s.slot];
        chamfer(g, W / 2 - 430, y - 32, 860, 64, 16);
        fillStroke(g, 'rgba(9,16,34,0.9)', PLAYER_COLORS[s.slot], 3);
        text(g, `${i + 1}`, W / 2 - 390, y + 2, 40, '#ffffff', 'center', 900);
        drawSprite(g, art.ship(s.slot, s.loadout, arrow), W / 2 - 320, y, 0, 0.36);
        text(g, `${pilotName(s.slot).toUpperCase()} ${s.slot + 1} · ${bondTitle(s, i === 0)}${i === 0 && ships.length > 1 ? ' · TOP PILOT' : ''}`, W / 2 - 270, y - 4, 30, PLAYER_COLORS[s.slot], 'left', 900, 2);
        text(g, `${s.kills} down · ${accuracy(s)}% accuracy · ${s.deaths} lost · ${s.cratesTaken} crates${bossTotal > 0 ? ` · ${Math.round((100 * s.bossDmg) / bossTotal)}% boss` : ''}`, W / 2 - 270, y + 24, 22, '#cddcf4', 'left', 600);
        text(g, `${s.score.toLocaleString('en-US')} pts`, W / 2 + 390, y + 2, 34, '#ffffff', 'right', 800);
      });
      const awards: string[] = [];
      const all = v.world?.ships ?? [];
      const sharp = [...all].filter((s) => s.shotsFired > 0).sort((x, y) => y.hitsLanded / y.shotsFired - x.hitsLanded / x.shotsFired)[0];
      if (sharp) awards.push(`Sharpshooter: ${pilotName(sharp.slot)}`);
      const scav = [...all].sort((x, y) => y.cratesTaken - x.cratesTaken)[0];
      if (scav && scav.cratesTaken > 0) awards.push(`Scavenger: ${pilotName(scav.slot)} (${scav.cratesTaken})`);
      const guard = [...all].sort((x, y) => y.revivesGiven - x.revivesGiven)[0];
      if (guard && guard.revivesGiven > 0) awards.push(`Guardian: ${pilotName(guard.slot)} (${guard.revivesGiven})`);
      if (awards.length) text(g, awards.join('   ·   '), W / 2, 480 + ships.length * 80 + 24, 26, '#ffd27a', 'center', 800, 2);
      if (v.world) text(g, `Seed ${v.world.seed}`, W / 2, 1000, 18, 'rgba(210,225,250,0.55)', 'center', 600, 1);
      footer(g);
      break;
    }
    case 'modes':
      shade(g, 0.55);
      header(g, 'MODES', 'Your lobby seats fly along. Boards keep every mode separate.');
      break;
    case 'map':
      shade(g, 0.55);
      header(g, 'CAMPAIGN', 'Fly a mission again, or practise its boss.');
      if (v.campaign.ngPlus > 0) text(g, `SECOND QUEST — LOOP ${v.campaign.ngPlus}` , W / 2, 235, 24, '#ffd27a', 'center', 800, 2);
      break;
    case 'codex': {
      shade(g, 0.62);
      const page = v.codexPage ?? 0;
      const titles = ['ENEMIES', 'BOSSES', 'UPGRADES', 'SCORING', 'ACHIEVEMENTS', 'HELP'];
      header(g, `CODEX — ${titles[page] ?? 'ENEMIES'}`, '');
      if (page === 0) {
        const kinds = ['scout', 'fighter', 'bomber', 'blimp', 'heli', 'stealth', 'jet', 'drone', 'mine', 'missile', 'supply'] as const;
        kinds.forEach((kind, i) => {
          const x = 260 + (i % 4) * 470;
          const y = 330 + Math.floor(i / 4) * 210;
          drawSprite(g, art.enemies[kind], x, y, Math.PI + Math.sin(t * 1.5 + i) * 0.3, 1.1);
          const seen = v.campaign.codex.seen.includes(kind);
          text(g, seen ? kind.toUpperCase() : '???', x, y + 90, 26, '#ffffff', 'center', 800, 2);
          if (seen) text(g, `down ${v.campaign.codex.kills[kind] ?? 0} · hurt by ${v.campaign.codex.deathsBy[kind] ?? 0}`, x, y + 124, 20, '#c9daf5', 'center', 600);
        });
      } else if (page === 1) {
        const bosses = ['zeppelin', 'colossus', 'carrier', 'aces', 'leviathan'] as const;
        bosses.forEach((boss, i) => {
          const x = 260 + (i % 3) * 560;
          const y = 380 + Math.floor(i / 3) * 300;
          drawSprite(g, boss === 'aces' ? art.ace : art.bosses[boss], x, y, Math.sin(t * 0.8 + i) * 0.1, boss === 'aces' ? 1.4 : 0.55);
          text(g, boss.toUpperCase(), x, y + 150, 28, '#ffdfdb', 'center', 800, 2);
        });
      } else if (page === 2) {
        const keys = Object.keys(UPGRADES) as (keyof typeof UPGRADES)[];
        const half = Math.ceil(keys.length / 2);
        keys.forEach((key, idx) => {
          const col = idx < half ? 0 : 1;
          const row = idx < half ? idx : idx - half;
          const bx = col === 0 ? 110 : W / 2 + 40;
          const by = 270 + row * 52;
          text(g, UPGRADES[key].name.toUpperCase(), bx, by, 22, '#ffffff', 'left', 800, 2);
          text(g, UPGRADES[key].blurb, bx + 260, by, 19, '#c9daf5', 'left', 600);
          text(g, `MAX ${UPGRADES[key].max}`, bx + 840, by, 18, '#ffd27a', 'right', 700, 2);
        });
      } else if (page === 3) {
        const lines = [
          'Grades: Gold needs 120% of par with no deaths; Silver is par; Bronze is 60%.',
          'Perfect waves pay 500. Assists pay 25%. Formation flight pays 10% more.',
          'Solo pilots score 1.25x. Grazes pay 10. Low flying pays 1.25x.',
          'Bomb kills chain through mines. Boss parts pay per point of damage.',
          'Armour rule: an armoured boss core takes 0.35x damage — break its guns first.',
          'Squad scaling: boss hull x(1 + 0.62 per extra pilot); wave counts +22% per extra pilot.',
          'Boards are local, per mission and per mode. No account, no uploads.',
        ];
        lines.forEach((line, i) => text(g, line, W / 2, 340 + i * 64, 30, '#ffffff', 'center', 600));
      } else if (page === 4) {
        const prog: Record<string, string> = {
          scavenger: `${Math.min(15, v.campaign.achStats.bestCrates)}/15 crates`,
          untouchable: `${Math.min(25, v.campaign.achStats.bestGraze)}/25 grazes`,
          lifesaver: `${Math.min(3, v.campaign.achStats.bestRevives)}/3 revives`,
          bombardier: `${Math.min(20, v.campaign.achStats.bombKills)}/20 bomb kills`,
        };
        let y = 280;
        for (const ach of ACHIEVEMENTS) {
          const owned = v.campaign.achievements.includes(ach.id);
          if (ach.hidden && !owned) {
            text(g, '???', W / 2 - 660, y, 26, '#5a6b85', 'left', 800, 2);
          } else {
            text(g, owned ? 'DONE' : '—', W / 2 - 700, y, 22, owned ? '#ffd27a' : '#5a6b85', 'center', 900);
            text(g, ach.name.toUpperCase(), W / 2 - 660, y, 26, owned ? '#ffffff' : '#8fa3bf', 'left', 800, 2);
            text(g, owned ? ach.desc : `${ach.desc}${prog[ach.id] ? ` · ${prog[ach.id]}` : ''}`, W / 2 - 300, y, 24, '#c9daf5', 'left', 600);
          }
          y += 46;
        }
      } else {
        const lines = [
          'Board setup: set each arrow on its pad; rings show who is seated.',
          'Arrow will not join? Reseat it, check the pad light, then lift and replace.',
          'New glyph? You get a fresh arrow; old upgrades stay with their slot.',
          'Browser: WASD or arrows fly; mouse scroll aims; F/right-click bombs.',
          'Aim feels backwards? Controls page has Invert Aim and Aim Speed.',
          'Comfort: Calm FX, captions, mono, big sprites live on the Comfort page.',
          'Glossary — Graze: skim a shot without being hit. Tag: shared boss target.',
          'SOAR is made by Bates LLC. batesai.org · help@batesai.org',
        ];
        lines.forEach((line, i) => text(g, line, W / 2, 300 + i * 62, 28, '#ffffff', 'center', 600));
      }
      break;
    }
    case 'test': {
      shade(g, 0.55);
      header(g, 'INPUT TEST', 'Every pilot, live. Move, aim, and press bomb.');
      let y = 360;
      if (!v.seats.length) text(g, 'No pilots seated — join from the lobby first.', W / 2, y, 30, '#c9daf5', 'center', 600);
      for (const seat of v.seats) {
        const deg = Math.round((seat.aim * 180) / Math.PI);
        text(g, `P${seat.slot + 1}  ${seat.source.toUpperCase()}`, W / 2 - 420, y, 32, PLAYER_COLORS[seat.slot], 'left', 800, 2);
        text(g, `x ${Math.round(seat.x)}  y ${Math.round(seat.y)}  aim ${deg}°`, W / 2 - 120, y, 28, '#ffffff', 'left', 700);
        if (seat.bomb) text(g, 'BOMB!', W / 2 + 380, y, 32, '#ffb13b', 'left', 900, 3);
        y += 56;
      }
      text(g, `Piece contacts lost: ${v.lifts ?? 0}`, W / 2, y + 30, 26, '#c9daf5', 'center', 600, 2);
      break;
    }
    default:
      break;
  }

  for (const w of v.widgets) widget(g, w, v.focus.filter((f) => f.id === w.id).map((f) => f.slot));

  if (v.screen === 'lobby') {
    for (const seat of v.seats) {
      const pad = v.widgets.find((w) => w.id === `pad:${seat.slot}`);
      if (!pad) continue;
      const arrow = v.campaign.arrows[seat.slot];
      const cx = pad.x + pad.w / 2;
      const cy = pad.y + pad.h / 2 + Math.sin(t * 3 + seat.slot) * 8;
      // Engine glow behind the pad preview reflects the pilot's chosen flame crest.
      const flameCol = CREST_COLORS[arrow?.crest ?? 0] ?? PLAYER_COLORS[seat.slot];
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.35 + Math.sin(t * 10 + seat.slot) * 0.1;
      disc(g, cx, cy + 84, 34, radial(g, cx, cy + 84, 0, 34, [[0, '#ffffff'], [0.45, flameCol], [1, 'rgba(0,0,0,0)']]));
      g.restore();
      drawSprite(g, art.ship(seat.slot, arrow.loadout, arrow), cx, cy - 10, seat.aim, 1.25);
      const rank = PILOT_RANKS[pilotLevel(arrow.stats.lifetimeScore)] ?? 'Cadet';
      text(g, `${CRESTS[arrow.crest] ?? 'Afterburner'} · ${upgradeCount(arrow.loadout)} upg · ${rank}`, cx, pad.y + pad.h - 26, 18, '#cddcf4', 'center', 700, 2);
    }
  }
}
