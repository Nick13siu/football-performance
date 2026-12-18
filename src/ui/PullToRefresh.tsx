import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { db } from '../db/db';
import { syncGarmin } from '../garmin/sync';
import { syncDevices } from '../db/deviceSync';
import { syncSpielerPlus } from '../calendar/sync';

const THRESHOLD = 80; // Pixel, ab denen beim Loslassen aktualisiert wird
const MAX = 120;

/** Sucht eine neue App-Version (Service Worker) und wartet kurz, bis sie aktiv ist. */
async function updateApp() {
  const reg = await navigator.serviceWorker?.getRegistration?.().catch(() => undefined);
  if (!reg) return;
  await reg.update().catch(() => {});
  const sw = reg.installing ?? reg.waiting;
  if (!sw) return;
  await new Promise<void>((resolve) => {
    const t = setTimeout(resolve, 5000);
    sw.addEventListener('statechange', () => { if (sw.state === 'activated') { clearTimeout(t); resolve(); } });
  });
}

/** Kalender neu laden, wenn ein Weg eingerichtet ist (GitHub-Passwort oder URL). */
async function syncCalendar() {
  const viaGitHub = await db.settings.get('calendarPassphrase').catch(() => undefined);
  const s = await db.syncStatus.get('spielerplus').catch(() => undefined);
  if (viaGitHub?.value || s?.url) await syncSpielerPlus().catch(() => {});
  if (viaGitHub?.value) await syncGarmin().catch(() => {});
  if ((await db.settings.get('syncToken').catch(() => undefined))?.value) await syncDevices().catch(() => {});
}

export async function refreshEverything() {
  await Promise.all([updateApp(), syncCalendar()]);
  location.reload();
}

/** Nach unten ziehen (ganz oben auf der Seite) und loslassen: App-Update suchen, Kalender holen, neu laden. */
export default function PullToRefresh() {
  const { pathname } = useLocation();
  const disabled = pathname.startsWith('/training/workout'); // laufendes Training nicht versehentlich neu laden
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const pullRef = useRef(0);

  useEffect(() => {
    if (disabled || busy) return;
    const onStart = (e: TouchEvent) => {
      if (window.scrollY > 0 || e.touches.length !== 1) { start.current = null; return; }
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };
    const onMove = (e: TouchEvent) => {
      if (!start.current) return;
      const dy = e.touches[0].clientY - start.current.y;
      const dx = Math.abs(e.touches[0].clientX - start.current.x);
      if (dy <= 0 || dx > dy || window.scrollY > 0) { pullRef.current = 0; setPull(0); return; }
      const v = Math.min(MAX, dy * 0.5); // gedämpft wie bei nativen Apps
      pullRef.current = v; setPull(v);
    };
    const onEnd = () => {
      const v = pullRef.current;
      start.current = null; pullRef.current = 0;
      if (v >= THRESHOLD * 0.75) { setBusy(true); setPull(56); refreshEverything(); }
      else setPull(0);
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, [disabled, busy]);

  if (pull <= 0 && !busy) return null;
  const ready = pull >= THRESHOLD * 0.75;
  return (
    <div className="ptr" style={{ transform: `translate(-50%, ${pull - 44}px)` }} role="status" aria-live="polite">
      <span className={busy ? 'ptr-spin' : ''} style={{ transform: busy ? undefined : `rotate(${pull * 3}deg)` }}>↻</span>
      <small>{busy ? 'Aktualisiere …' : ready ? 'Loslassen zum Aktualisieren' : 'Ziehen zum Aktualisieren'}</small>
    </div>
  );
}
