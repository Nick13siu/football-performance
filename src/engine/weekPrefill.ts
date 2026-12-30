import type { Pin, Pins, PlanDay } from './weekPlan';

/**
 * Montags-Vorbefüllung (Nick, 24.12.): beim ersten Öffnen einer neuen Woche wird der Wochenplan bis Sonntag festgehalten.
 * Grundlage sind die Termine aus SpielerPlus (rollierend, nichts fest auf Mo/Di/Do). Ändert sich in der Woche ein Termin,
 * wird der Rest der Woche neu vorbefüllt (ein neues Spiel ändert auch die Nachbartage). Eigene Festlegungen bleiben immer.
 */
export interface Prefill {
  week: string; sig: Record<string, string>;
  /** Stand der Kalenderdaten, mit denen geplant wurde. */
  cal?: string;
}

/** Kennt dieses Gerät mindestens die Termine, mit denen das andere geplant hat? Sonst planen sich zwei Geräte gegenseitig um. */
export const calendarUpToDate = (own: string | undefined, prefill: Prefill) => !prefill.cal || (own ?? '') >= prefill.cal;

/** Termin-Fingerabdruck eines Tages: Vereinstraining und Spiel mit Uhrzeit. */
export const daySig = (d: Pick<PlanDay, 'club' | 'match'>) => `${d.club?.start ?? ''}|${d.match?.start ?? ''}`;

/** Pins für heute bis Sonntag der laufenden Woche aus dem berechneten Plan. Tage mit eigenen Pins oder Erledigtem bleiben unberührt. */
export function prefillPins(days: PlanDay[], pins: Pins, todayKey: string): { pins: Pins; prefill: Prefill } {
  const week = days.find((d) => d.key === todayKey)?.weekKey ?? days[0].weekKey;
  const next: Pins = { ...pins };
  const sig: Record<string, string> = {};
  for (const d of days) {
    if (d.weekKey !== week || d.key < todayKey) continue;
    sig[d.key] = daySig(d);
    if (pins[d.key] || d.sessions.some((s) => s.done)) continue;
    const list: Pin[] = d.sessions.map((s) => ({ planId: s.planId, sessionKey: s.sessionKey, kind: s.kind, title: s.title, minutes: s.minutes, auto: true }));
    if (!list.length) continue;
    next[d.key] = list;
  }
  return { pins: next, prefill: { week, sig } };
}

/** Tage der Woche, deren Termine sich seit der Vorbefüllung geändert haben (dann wird der Rest der Woche neu vorbefüllt). */
export function stalePrefill(days: PlanDay[], prefill: Prefill | undefined): string[] {
  if (!prefill) return [];
  return days.filter((d) => d.weekKey === prefill.week && prefill.sig[d.key] != null && prefill.sig[d.key] !== daySig(d)).map((d) => d.key);
}
