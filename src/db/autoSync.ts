import { useSyncExternalStore } from 'react';
import { db } from './db';
import { hasPendingChanges, installTracking, loadSyncState, OfflineError, syncDevices } from './deviceSync';
import { syncSpielerPlus } from '../calendar/sync';
import { loadGarmin, syncGarmin } from '../garmin/sync';

/**
 * Automatischer Abgleich, solange die App offen ist:
 * - eigene Eingabe: nach 3 s hochladen, beim Verlassen der App sofort
 * - andere Geräte: alle 10 s nachsehen (GitHub antwortet meist „304 unverändert“, ohne Inhalt)
 * - App geöffnet oder wieder online: sofort
 * Im Hintergrund läuft nichts: iPhone und iPad halten Web-Apps dort an.
 */
const AFTER_INPUT = 3000, LOOK_EVERY = 10000, MAX_WAIT = 15 * 60000, CALENDAR_EVERY = 30 * 60000;

export interface LiveSync { phase: 'off' | 'syncing' | 'ok' | 'offline' | 'error'; at?: number }
let live: LiveSync = { phase: 'off' };
const listeners = new Set<() => void>();
const set = (s: LiveSync) => { if (s.phase === live.phase && s.at === live.at) return; live = s; listeners.forEach((l) => l()); };
export const useLiveSync = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => live);

const enabled = async () => !!(await db.settings.get('syncToken').catch(() => undefined))?.value;
let fails = 0;
let inputTimer: ReturnType<typeof setTimeout> | undefined;
let lookTimer: ReturnType<typeof setTimeout> | undefined;

/** Ein Durchgang. quick = nur nachsehen, wenn hier nichts Neues liegt. */
export async function syncNow(quick = false): Promise<void> {
  if (!(await enabled())) { set({ phase: 'off' }); return; }
  if (navigator.onLine === false) { set({ phase: 'offline', at: live.at }); return; }
  if (!quick || hasPendingChanges()) set({ phase: 'syncing', at: live.at });
  try {
    const s = await syncDevices(db, { quick });
    if (s.lastError) { fails++; set({ phase: 'error', at: live.at }); }
    else { fails = 0; set({ phase: 'ok', at: Date.now() }); }
  } catch (e) {
    fails++;
    set({ phase: e instanceof OfflineError ? 'offline' : 'error', at: live.at });
  }
  // Während des Abgleichs kam eine neue Eingabe dazu: gleich noch einmal.
  if (!fails && hasPendingChanges()) { if (document.visibilityState === 'visible') onInput(); else syncNow(true); }
  look();
}
/** Nach Fehlern seltener nachsehen, damit GitHub nicht weiter bremst. */
const pause = () => Math.min(MAX_WAIT, fails ? 30000 * 2 ** (fails - 1) : LOOK_EVERY);
function look() {
  clearTimeout(lookTimer);
  if (document.visibilityState !== 'visible') return;
  lookTimer = setTimeout(() => { refreshCalendars(); syncNow(true); }, pause());
}
function onInput() {
  clearTimeout(inputTimer);
  inputTimer = setTimeout(() => syncNow(true), Math.max(AFTER_INPUT, fails ? pause() : 0));
}

/** SpielerPlus und Garmin nachladen, wenn der letzte Versuch älter als 30 Minuten ist. */
export async function refreshCalendars(maxAge = CALENDAR_EVERY) {
  const old = (iso?: string) => !iso || Date.now() - new Date(iso).getTime() > maxAge;
  const s = await db.syncStatus.get('spielerplus').catch(() => undefined);
  const pass = (await db.settings.get('calendarPassphrase').catch(() => undefined))?.value;
  if ((s?.url || pass) && old(s?.lastAttempt)) await syncSpielerPlus().catch(() => {});
  const g = await loadGarmin().catch(() => undefined);
  if (pass && old(g?.lastAttempt)) await syncGarmin().catch(() => {});
}

/**
 * Vor automatischen Planungen: erst den Stand der anderen Geräte holen, sonst plant ein lange nicht
 * geöffnetes iPad deine Woche neu und überschreibt sie. Wartet höchstens 6 s (z. B. ohne Netz).
 */
export async function awaitFresh(): Promise<void> {
  if (!(await enabled()) || (live.phase === 'ok' && Date.now() - (live.at ?? 0) < 60000)) return;
  await Promise.race([syncNow(true), new Promise<void>((r) => setTimeout(r, 6000))]);
}

export function startAutoSync() {
  installTracking(db, onInput);
  loadSyncState().then((s) => { if (s.lastSync && !live.at) live = { ...live, at: new Date(s.lastSync).getTime() }; }).catch(() => {});
  const open = () => { fails = 0; refreshCalendars(); syncNow(true); };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') open();
    else { clearTimeout(lookTimer); if (hasPendingChanges()) { clearTimeout(inputTimer); syncNow(true); } }
  });
  window.addEventListener('online', open);
  window.addEventListener('offline', () => enabled().then((on) => { if (on) set({ phase: 'offline', at: live.at }); }));
  return open;
}
