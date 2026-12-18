import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { applySkips, type ClubBreak } from '../engine/clubBreak';
import fixedBreaks from '../../content/clubBreaks.json';

/** Fest hinterlegte Pausen (content/clubBreaks.json, gelten auch für Push-Erinnerungen). */
export const FIXED_BREAKS = fixedBreaks as ClubBreak[];
/** Nur die selbst angelegten Pausen (auf dem Gerät). */
export async function loadOwnClubBreaks(): Promise<ClubBreak[]> {
  return ((await db.settings.get('clubBreaks'))?.value as ClubBreak[] | undefined) ?? [];
}
export async function loadClubBreaks(): Promise<ClubBreak[]> {
  return [...FIXED_BREAKS, ...(await loadOwnClubBreaks())];
}
export const useClubBreaks = () => useLiveQuery(loadOwnClubBreaks);
export async function saveClubBreaks(b: ClubBreak[]) { await db.settings.put({ key: 'clubBreaks', value: b }); }

/** Alle Termine mit Vereinspausen und eigenen Absagen. Überall statt db.events.toArray() verwenden. */
export async function loadEvents() {
  const [events, breaks, overrides] = await Promise.all([db.events.toArray(), loadClubBreaks(), db.eventOverrides.toArray()]);
  return applySkips(events, breaks, overrides);
}

/** Einen Termin selbst absagen oder wieder zulassen (z. B. Spiel entfällt, Platzsperre). */
export async function setEventSkipped(eventId: number, skipped: boolean) {
  const o = await db.eventOverrides.where('eventId').equals(eventId).first();
  if (o) await db.eventOverrides.update(o.id!, { cancelled: skipped });
  else await db.eventOverrides.add({ eventId, cancelled: skipped });
}
