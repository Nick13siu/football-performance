import type { CalendarEvent, EventOverride, EventType } from '../db/types';

/** Vereinspause (z. B. Winterpause): Vereinstermine in diesem Zeitraum zählen in der App nicht, SpielerPlus bleibt unverändert. */
export interface ClubBreak { from: string; to: string; label: string; matchesToo?: boolean }

const dayKey = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/**
 * Wendet Vereinspausen und eigene Absagen auf die Termine an: betroffene Termine gelten als abgesagt
 * (cancelled) und bekommen einen Grund. Eigene Termine (manuell) bleiben immer, Spiele nur wenn matchesToo.
 */
export function applySkips(events: CalendarEvent[], breaks: ClubBreak[], overrides: EventOverride[] = []): CalendarEvent[] {
  const own = new Set(overrides.filter((o) => o.cancelled).map((o) => o.eventId));
  const typeOf = new Map<number, EventType>(overrides.filter((o) => o.typeOverride).map((o) => [o.eventId, o.typeOverride!]));
  return events.map((e) => {
    if (e.cancelled) return e;
    if (e.id != null && own.has(e.id)) return { ...e, cancelled: true, skipReason: 'von dir abgesagt' };
    if (e.source === 'manual') return e;
    const t = (e.id != null && typeOf.get(e.id)) || e.type;
    const day = dayKey(e.start);
    const br = breaks.find((b) => b.from <= day && day <= b.to && (t === 'club_training' || (b.matchesToo && t === 'match')));
    return br ? { ...e, cancelled: true, skipReason: br.label || 'Vereinspause' } : e;
  });
}
