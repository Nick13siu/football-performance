import { useEffect } from 'react';

let ctx: AudioContext | null = null;
/** Kurzer Signalton (WebAudio). Muss einmal nach einem Tippen gestartet worden sein (iOS). */
export function beep(ms = 180, freq = 880) {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = freq; o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.25, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + ms / 1000);
    o.start(); o.stop(ctx.currentTime + ms / 1000);
  } catch { /* kein Ton möglich */ }
  navigator.vibrate?.(ms);
}
/** Ton-Ausgabe nach einem Tippen freischalten (iOS spielt sonst nichts ab). */
export function unlockAudio() { beep(1, 20); }

/** Display wach halten, solange active (Screen Wake Lock API; wo nicht unterstützt, passiert nichts). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let stop = false;
    const req = async () => { try { lock = await navigator.wakeLock.request('screen'); } catch { /* z. B. Energiesparmodus */ } };
    const vis = () => { if (document.visibilityState === 'visible' && !stop) void req(); };
    void req();
    document.addEventListener('visibilitychange', vis);
    return () => { stop = true; document.removeEventListener('visibilitychange', vis); void lock?.release(); };
  }, [active]);
}
