import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { seed } from './db/seed';
import { db } from './db/db';
import { syncSpielerPlus } from './calendar/sync';
import { loadGarmin, syncGarmin } from './garmin/sync';
import { installTracking, loadSyncState, syncDevices, withoutTracking } from './db/deviceSync';

/** Abgleich nach Änderungen: 15 s warten, damit mehrere Eingaben zusammen hochgehen. */
let syncTimer: ReturnType<typeof setTimeout> | undefined;
const hasToken = async () => !!(await db.settings.get('syncToken').catch(() => undefined))?.value;
const scheduleSync = () => { clearTimeout(syncTimer); syncTimer = setTimeout(async () => { if (await hasToken()) syncDevices().catch(() => {}); }, 15000); };
async function syncIfStale(minutes: number) {
  if (!(await hasToken())) return;
  const s = await loadSyncState().catch(() => ({ lastSync: undefined }));
  if (!s.lastSync || Date.now() - new Date(s.lastSync).getTime() > minutes * 60000) syncDevices().catch(() => {});
}

async function boot() {
  // Wenn die Datenbank nicht verfügbar ist (z. B. privater Modus), trotzdem starten statt eine leere Seite zu zeigen.
  installTracking(db, scheduleSync);
  try { await withoutTracking(seed); } catch (e) { console.error('Datenbank konnte nicht vorbereitet werden', e); }
  navigator.storage?.persist?.().catch(() => {});
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
  // Beim Start im Hintergrund aktualisieren, wenn eine URL hinterlegt und der letzte Abruf > 30 Min her ist.
  const s = await db.syncStatus.get('spielerplus').catch(() => undefined);
  const viaGitHub = await db.settings.get('calendarPassphrase').catch(() => undefined);
  if ((s?.url || viaGitHub?.value) && (!s?.lastAttempt || Date.now() - new Date(s.lastAttempt).getTime() > 30 * 60000)) syncSpielerPlus().catch(() => {});
  const g = await loadGarmin().catch(() => undefined);
  if (viaGitHub?.value && (!g?.lastAttempt || Date.now() - new Date(g.lastAttempt).getTime() > 30 * 60000)) syncGarmin().catch(() => {});
  syncIfStale(0);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncIfStale(2); });
}
boot();
