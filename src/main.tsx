import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { seed } from './db/seed';
import { db } from './db/db';
import { syncSpielerPlus } from './calendar/sync';
import { loadGarmin, syncGarmin } from './garmin/sync';

async function boot() {
  // Wenn die Datenbank nicht verfügbar ist (z. B. privater Modus), trotzdem starten statt eine leere Seite zu zeigen.
  try { await seed(); } catch (e) { console.error('Datenbank konnte nicht vorbereitet werden', e); }
  navigator.storage?.persist?.().catch(() => {});
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
  // Beim Start im Hintergrund aktualisieren, wenn eine URL hinterlegt und der letzte Abruf > 30 Min her ist.
  const s = await db.syncStatus.get('spielerplus').catch(() => undefined);
  const viaGitHub = await db.settings.get('calendarPassphrase').catch(() => undefined);
  if ((s?.url || viaGitHub?.value) && (!s?.lastAttempt || Date.now() - new Date(s.lastAttempt).getTime() > 30 * 60000)) syncSpielerPlus().catch(() => {});
  const g = await loadGarmin().catch(() => undefined);
  if (viaGitHub?.value && (!g?.lastAttempt || Date.now() - new Date(g.lastAttempt).getTime() > 30 * 60000)) syncGarmin().catch(() => {});
}
boot();
