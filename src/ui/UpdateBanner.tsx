import { useEffect, useState } from 'react';
import { refreshEverything } from './PullToRefresh';

export const APP_VERSION = __APP_VERSION__;
export const BUILT_AT = __BUILT_AT__;

/** Fragt version.json ab (am Offline-Cache vorbei). Liefert die neue Version, wenn sie von der laufenden abweicht. */
export async function checkForUpdate(): Promise<string | null> {
  if (APP_VERSION === 'dev' || !navigator.onLine) return null;
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return null;
    const v = (await r.json()) as { version?: string };
    return v.version && v.version !== APP_VERSION ? v.version : null;
  } catch { return null; }
}

/**
 * Notfall: Offline-Caches löschen, Service Worker aktualisieren und neu laden (wenn iOS an einer alten Version hängt).
 * Der Service Worker wird bewusst nicht abgemeldet, sonst ginge das Push-Abo verloren.
 */
export async function hardReload() {
  const reg = await navigator.serviceWorker?.getRegistration?.().catch(() => undefined);
  await reg?.update().catch(() => {});
  const keys = (await caches?.keys?.().catch(() => [])) ?? [];
  await Promise.all(keys.map((k) => caches.delete(k)));
  location.reload();
}

/** Banner „Neue Version verfügbar“: prüft beim Start, beim Zurückkehren in die App und alle 30 Minuten. */
export default function UpdateBanner() {
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const run = () => { checkForUpdate().then(setNext); };
    run();
    const t = window.setInterval(run, 30 * 60000);
    const vis = () => { if (document.visibilityState === 'visible') run(); };
    document.addEventListener('visibilitychange', vis);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, []);
  if (!next) return null;
  return (
    <button className="update-banner" disabled={busy} onClick={async () => {
      setBusy(true);
      // Zweiter Versuch derselben Version: Caches hart leeren.
      const tried = sessionStorage.getItem('updateTried');
      if (tried === next) { await hardReload(); return; }
      sessionStorage.setItem('updateTried', next);
      await refreshEverything();
    }}>
      {busy ? 'Aktualisiere …' : <>Neue Version verfügbar – <b>tippen zum Aktualisieren</b></>}
    </button>
  );
}
