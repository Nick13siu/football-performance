import { db as defaultDb, type PerformanceDB } from '../db/db';
import type { CalendarEvent, EventSource } from '../db/types';
import { parseIcs, toHttps } from './ics';

export interface SyncResult { added: number; updated: number; removed: number; unchanged: number; }

/**
 * Gleicht importierte Termine über die UID ab: neue anlegen, geänderte aktualisieren,
 * in der Quelle verschwundene zukünftige Termine als abgesagt markieren (nicht löschen,
 * damit eigene Ergänzungen erhalten bleiben). Schreibt nie zurück zu SpielerPlus.
 */
export async function mergeEvents(incoming: CalendarEvent[], source: EventSource, db: PerformanceDB = defaultDb, now = new Date()): Promise<SyncResult> {
  const result: SyncResult = { added: 0, updated: 0, removed: 0, unchanged: 0 };
  const importedAt = now.toISOString();
  await db.transaction('rw', db.events, async () => {
    const existing = await db.events.where('source').equals(source).toArray();
    const byUid = new Map(existing.map((e) => [e.externalUid, e]));
    const seen = new Set<string>();
    for (const ev of incoming) {
      const uid = ev.externalUid!;
      if (seen.has(uid)) continue; // Duplikate im Feed ignorieren
      seen.add(uid);
      const old = byUid.get(uid);
      if (!old) { await db.events.add({ ...ev, importedAt }); result.added++; }
      else if (old.contentHash !== ev.contentHash || old.cancelled) {
        await db.events.update(old.id!, { ...ev, importedAt, cancelled: ev.cancelled });
        result.updated++;
      } else result.unchanged++;
    }
    for (const old of existing) {
      if (!seen.has(old.externalUid!) && !old.cancelled && new Date(old.start) > now) {
        await db.events.update(old.id!, { cancelled: true });
        result.removed++;
      }
    }
  });
  return result;
}

export async function syncSpielerPlus(db: PerformanceDB = defaultDb): Promise<SyncResult> {
  const status = (await db.syncStatus.get('spielerplus')) ?? { id: 'spielerplus' as const, importedCount: 0 };
  const now = new Date().toISOString();
  if (!status.url) throw new Error('Keine SpielerPlus-Kalender-URL hinterlegt.');
  const proxy = (await db.settings.get('icsProxy'))?.value as string | undefined;
  const target = toHttps(status.url);
  const fetchUrl = proxy ? `${proxy}${encodeURIComponent(target)}` : target;
  try {
    const res = await fetch(fetchUrl, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Server antwortet mit HTTP ${res.status}.`);
    const text = await res.text();
    if (!text.includes('BEGIN:VCALENDAR')) throw new Error('Antwort ist keine Kalenderdatei (ICS).');
    const team = (await db.settings.get('teamName'))?.value as string | undefined;
    const r = await mergeEvents(parseIcs(text, 'spielerplus', team), 'spielerplus', db);
    const count = await db.events.where('source').equals('spielerplus').count();
    await db.syncStatus.put({ ...status, lastAttempt: now, lastSuccess: now, lastError: undefined, importedCount: count });
    return r;
  } catch (e) {
    let msg = e instanceof Error ? e.message : String(e);
    if (e instanceof TypeError) {
      msg = 'Abruf vom Browser blockiert (vermutlich CORS oder offline). Nutze den ICS-Datei-Import oder einen eigenen Proxy (Einstellungen).';
    }
    await db.syncStatus.put({ ...status, lastAttempt: now, lastError: msg });
    throw new Error(msg);
  }
}

export async function importIcsFile(text: string, db: PerformanceDB = defaultDb) {
  const team = (await db.settings.get('teamName'))?.value as string | undefined;
  return mergeEvents(parseIcs(text, 'ics_file', team), 'ics_file', db);
}
