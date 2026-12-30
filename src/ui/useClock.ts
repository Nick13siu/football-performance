import { useSyncExternalStore } from 'react';

/**
 * Gemeinsame Uhr in 5-Minuten-Schritten für alle Werte, die von der Uhrzeit abhängen (Match-Readiness, Muskel-Ampel, Tageskarte).
 * Ohne sie zeigt ein Gerät, das nur aus dem Hintergrund zurückkommt, noch die Werte vom letzten Öffnen.
 */
const STEP = 5 * 60000;
const read = () => Math.floor(Date.now() / STEP);
const listeners = new Set<() => void>();
const tick = () => listeners.forEach((l) => l());
let timer: ReturnType<typeof setInterval> | undefined;
function subscribe(l: () => void) {
  if (!listeners.size) { timer = setInterval(tick, 15000); document.addEventListener('visibilitychange', tick); window.addEventListener('pageshow', tick); }
  listeners.add(l);
  return () => {
    listeners.delete(l);
    if (!listeners.size) { clearInterval(timer); document.removeEventListener('visibilitychange', tick); window.removeEventListener('pageshow', tick); }
  };
}
/** Als Abhängigkeit in useLiveQuery einsetzen. */
export const useClock = () => useSyncExternalStore(subscribe, read);
