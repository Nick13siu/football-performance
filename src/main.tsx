import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { seed } from './db/seed';
import { withoutTracking } from './db/deviceSync';
import { startAutoSync } from './db/autoSync';

async function boot() {
  // Wenn die Datenbank nicht verfügbar ist (z. B. privater Modus), trotzdem starten statt eine leere Seite zu zeigen.
  const open = startAutoSync();
  try { await withoutTracking(seed); } catch (e) { console.error('Datenbank konnte nicht vorbereitet werden', e); }
  navigator.storage?.persist?.().catch(() => {});
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
  open();
}
boot();
