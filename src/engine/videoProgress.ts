import type { Plan, Workout } from '../db/types';

/**
 * Steigerung bei Video-Einheiten (Nick, 24.12.). Planungsregel der App nach dem Prinzip der progressiven Belastung
 * (ACSM 2009): Einheit leicht (RPE ≤ 6) → nächstes Mal eine Stufe schwerer, sehr schwer (RPE ≥ 9) → eine Stufe zurück.
 */
export const VIDEO_STEPS: Record<string, string[]> = {
  upper: ['Video normal mitmachen, saubere Technik.', 'Rucksack bei den Liegestütz-Teilen.', 'Zusätzlich 3 s absenken.', 'Letzten Block wiederholen.'],
  legs: ['Video normal mitmachen, saubere Technik.', 'Rucksack oder Kurzhanteln halten.', '3 s absenken, unten 1 s halten.', 'Letzten Block wiederholen.'],
  core: ['Video normal mitmachen.', 'Halteübungen je 10 s länger.', 'Pausen im Video halbieren.', 'Letzten Block wiederholen.'],
  zone2: ['Locker mitlaufen, ganze Sätze sprechen.', '5 Min länger laufen.', '10 Min länger laufen.', 'Letzte 5 Min zügiger.'],
};
export const MAX_STEP = 4;

export function videoLevel(rpes: number[]): number {
  let lvl = 1;
  for (const r of rpes) { if (r <= 6) lvl = Math.min(MAX_STEP, lvl + 1); else if (r >= 9) lvl = Math.max(1, lvl - 1); }
  return lvl;
}

/** RPE-Werte der abgeschlossenen Einheiten mit diesem Video, älteste zuerst. */
export function videoRpes(n: number, plans: Plan[], workouts: Workout[], excludeId?: number): number[] {
  const withVideo = new Set(plans.flatMap((p) => p.sessions.filter((s) => s.video === n).map((s) => `${p.id}:${s.key}`)));
  return workouts.filter((w) => w.finishedAt && w.id !== excludeId && w.rpe != null && (withVideo.has(`${w.planId}:${w.sessionKey}`) || !!w.videos?.includes(n)))
    .sort((a, b) => a.finishedAt!.localeCompare(b.finishedAt!)).map((w) => w.rpe!);
}

export interface VideoCoach { level: number; tip: string; last?: number; change: 'up' | 'down' | 'same' | 'new' }
export function videoCoach(kind: string | undefined, rpes: number[]): VideoCoach {
  const steps = VIDEO_STEPS[kind ?? ''] ?? VIDEO_STEPS.upper;
  const level = videoLevel(rpes);
  const before = videoLevel(rpes.slice(0, -1));
  const last = rpes[rpes.length - 1];
  return { level, tip: steps[level - 1], last, change: last == null ? 'new' : level > before ? 'up' : level < before ? 'down' : 'same' };
}
