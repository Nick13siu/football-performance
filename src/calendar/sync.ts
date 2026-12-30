import { db as defaultDb, type PerformanceDB } from '../db/db';
import type { CalendarEvent, EventSource } from '../db/types';
import { parseIcs, toHttps } from './ics';
import { decryptCalendar, type EncryptedCalendar } from '../crypto/calendarCrypto';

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
      else if (old.contentHash !== ev.contentHash || old.cancelled || old.gone) {
        await db.events.update(old.id!, { ...ev, importedAt, cancelled: ev.cancelled, gone: undefined });
        result.updated++;
      } else result.unchanged++;
    }
    for (const old of existing) {
      if (seen.has(old.externalUid!) || old.cancelled) continue;
      if (new Date(old.start) > now) {
        await db.events.update(old.id!, { cancelled: true });
        result.removed++;
      } else if (!old.gone) await db.events.update(old.id!, { gone: true });
    }
  });
  return result;
}

/** Liest den Kalender, den GitHub Actions verschlüsselt neben der App ablegt (gleiche Domain, kein CORS-Problem). */
async function fetchViaGitHub(passphrase: string): Promise<{ text: string; dataTime: string }> {
  const res = await fetch(`./calendar.enc.json?t=${Date.now()}`, { cache: 'no-store' });
  if (res.status === 404) throw new Error('Noch keine Kalenderdaten auf GitHub. Sind die beiden Secrets eingetragen und ist der Workflow gelaufen?');
  if (!res.ok) throw new Error(`Kalenderdatei nicht abrufbar (HTTP ${res.status}).`);
  let payload: EncryptedCalendar;
  try { payload = JSON.parse(await res.text()); } catch { payload = {} as EncryptedCalendar; }
  if (payload.v !== 1) throw new Error('Noch keine Kalenderdaten auf GitHub. Sind die beiden Secrets eingetragen und ist der Workflow gelaufen?');
  return { text: await decryptCalendar(payload, passphrase), dataTime: payload.createdAt };
}

async function fetchDirect(url: string, db: PerformanceDB): Promise<string> {
  const proxy = (await db.settings.get('icsProxy'))?.value as string | undefined;
  const target = toHttps(url);
  try {
    const res = await fetch(proxy ? `${proxy}${encodeURIComponent(target)}` : target, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Server antwortet mit HTTP ${res.status}.`);
    return await res.text();
  } catch (e) {
    if (e instanceof TypeError) throw new Error('Abruf vom Browser blockiert (CORS). Nutze den Weg über GitHub oder den ICS-Datei-Import.');
    throw e;
  }
}

export async function syncSpielerPlus(db: PerformanceDB = defaultDb): Promise<SyncResult> {
  const status = (await db.syncStatus.get('spielerplus')) ?? { id: 'spielerplus' as const, importedCount: 0 };
  const now = new Date().toISOString();
  const passphrase = (await db.settings.get('calendarPassphrase'))?.value as string | undefined;
  try {
    let text: string;
    let dataTime: string | undefined;
    if (passphrase) ({ text, dataTime } = await fetchViaGitHub(passphrase));
    else if (status.url) text = await fetchDirect(status.url, db);
    else throw new Error('Weder GitHub-Passwort noch Kalender-URL hinterlegt.');
    if (!text.includes('BEGIN:VCALENDAR')) throw new Error('Antwort ist keine Kalenderdatei (ICS).');
    const team = (await db.settings.get('teamName'))?.value as string | undefined;
    const r = await mergeEvents(parseIcs(text, 'spielerplus', team), 'spielerplus', db);
    const count = await db.events.where('source').equals('spielerplus').count();
    await db.syncStatus.put({ ...status, lastAttempt: now, lastSuccess: now, lastError: undefined, importedCount: count, dataTime });
    return r;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.syncStatus.put({ ...status, lastAttempt: now, lastError: msg });
    throw new Error(msg);
  }
}

export async function importIcsFile(text: string, db: PerformanceDB = defaultDb) {
  const team = (await db.settings.get('teamName'))?.value as string | undefined;
  return mergeEvents(parseIcs(text, 'ics_file', team), 'ics_file', db);
}
