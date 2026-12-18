import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { decryptCalendar, type EncryptedCalendar } from '../crypto/calendarCrypto';
import type { GarminActivity, GarminData, GarminDay } from './extract';

export interface GarminState { data?: GarminData; lastAttempt?: string; lastSuccess?: string; error?: string; notSetUp?: boolean }
const KEY = 'garmin';
const IMPORTED = 'garminImported';

export const loadGarmin = async () => ((await db.settings.get(KEY))?.value as GarminState | undefined) ?? {};
export const useGarmin = () => useLiveQuery(loadGarmin, []);
export const loadImported = async () => new Set(((await db.settings.get(IMPORTED))?.value as string[] | undefined) ?? []);
export async function markImported(id: string) {
  const s = await loadImported(); s.add(id);
  await db.settings.put({ key: IMPORTED, value: [...s].slice(-300) });
}

/** Holt garmin.enc.json (von GitHub Actions abgelegt) und entschlüsselt sie mit dem Kalender-Passwort. Daten bleiben auf dem Gerät. */
export async function syncGarmin(): Promise<GarminState> {
  const prev = await loadGarmin();
  const now = new Date().toISOString();
  const pass = (await db.settings.get('calendarPassphrase'))?.value as string | undefined;
  let next: GarminState;
  try {
    if (!pass) throw new Error('Kein Kalender-Passwort hinterlegt. Garmin nutzt dasselbe Passwort.');
    const res = await fetch(`./garmin.enc.json?t=${Date.now()}`, { cache: 'no-store' });
    if (res.status === 404) { next = { ...prev, lastAttempt: now, notSetUp: true, error: undefined }; }
    else {
      if (!res.ok) throw new Error(`Garmin-Datei nicht abrufbar (HTTP ${res.status}).`);
      let payload: EncryptedCalendar;
      try { payload = JSON.parse(await res.text()); } catch { throw new Error('Garmin-Datei ist beschädigt.'); }
      const data = JSON.parse(await decryptCalendar(payload, pass)) as GarminData;
      if (data.v !== 1) throw new Error('Unbekanntes Format der Garmin-Datei.');
      next = { data, lastAttempt: now, lastSuccess: now, notSetUp: false };
    }
  } catch (e) {
    next = { ...prev, lastAttempt: now, error: e instanceof Error ? e.message : String(e) };
  }
  await db.settings.put({ key: KEY, value: next });
  return next;
}

export const garminDay = (s: GarminState | undefined, date: string): GarminDay | undefined => s?.data?.days.find((d) => d.date === date);

/** Garmin-Aktivitäten der letzten 14 Tage, die noch nicht übernommen sind. */
export function openActivities(s: GarminState | undefined, imported: Set<string>, now = new Date()): GarminActivity[] {
  const from = new Date(now); from.setDate(now.getDate() - 14);
  return (s?.data?.activities ?? []).filter((a) => !imported.has(a.id) && new Date(a.start) >= from);
}
