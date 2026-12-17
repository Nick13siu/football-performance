import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { seed } from './db/seed';
import { db } from './db/db';
import { syncSpielerPlus } from './calendar/sync';

async function boot() {
  await seed();
  navigator.storage?.persist?.().catch(() => {});
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
  // Beim Start im Hintergrund aktualisieren, wenn eine URL hinterlegt und der letzte Abruf > 30 Min her ist.
  const s = await db.syncStatus.get('spielerplus');
  const viaGitHub = await db.settings.get('calendarPassphrase');
  if ((s?.url || viaGitHub?.value) && (!s?.lastAttempt || Date.now() - new Date(s.lastAttempt).getTime() > 30 * 60000)) syncSpielerPlus().catch(() => {});
}
boot();
