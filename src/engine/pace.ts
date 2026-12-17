// Pace-Vorgaben aus einem Wettkampfergebnis (Daniels-Gilbert-Gleichungen).
// C(v) = -4.60 + 0.182258 v + 0.000104 v²   (v in m/min, Sauerstoffkosten)
// f(t) = 0.8 + 0.1894393 e^(-0.012778 t) + 0.2989558 e^(-0.1932605 t)   (t in min, haltbarer Anteil)
// VDOT = C(v) / f(t). Zonen: E = 59–74 % VDOT; T = Renntempo für ~60 Min; I = Renntempo für ~12 Min;
// HM/M = gleichwertige Halbmarathon-/Marathonzeit. Quelle der Gleichungen und Zonenanker: RunDida-Rechner
// (verweist auf Daniels & Gilbert). Modellwerte, keine Messung.

export type Zone = 'E' | 'M' | 'HM' | 'T' | 'I' | 'R' | 'MAX';

export const cost = (v: number) => -4.6 + 0.182258 * v + 0.000104 * v * v;
export const frac = (tMin: number) => 0.8 + 0.1894393 * Math.exp(-0.012778 * tMin) + 0.2989558 * Math.exp(-0.1932605 * tMin);

/** VDOT aus Strecke (m) und Zeit (s). */
export function vdot(meters: number, seconds: number): number {
  const t = seconds / 60;
  return cost(meters / t) / frac(t);
}

/** Geschwindigkeit (m/min) zu Sauerstoffkosten c (Umkehrung der quadratischen Gleichung). */
export function speedForCost(c: number): number {
  const a = 0.000104, b = 0.182258, k = -4.6 - c;
  return (-b + Math.sqrt(b * b - 4 * a * k)) / (2 * a);
}

/** Gleichwertige Zeit (s) für eine Strecke bei gegebenem VDOT (Bisektion). */
export function equivalentTime(v: number, meters: number): number {
  let lo = 60, hi = 60 * 60 * 8;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (vdot(meters, mid) > v) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Tempo (m/min), das sich bei VDOT v etwa `minutes` lang halten lässt. */
export function speedForEffort(v: number, minutes: number): number {
  return speedForCost(v * frac(minutes));
}

export const secPerKm = (mPerMin: number) => 60000 / mPerMin;

export function fmtPace(sPerKm: number): string {
  const r = Math.round(sPerKm);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
}

export function fmtTime(s: number): string {
  const r = Math.round(s);
  const h = Math.floor(r / 3600), m = Math.floor((r % 3600) / 60), sec = r % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

export interface PaceZones {
  vdot: number;
  /** Sekunden pro km: [schnell, langsam] */
  zones: Record<Zone, [number, number] | null>;
  hmTime: number;
  tenKTime: number;
}

export function zonesFromRace(meters: number, seconds: number): PaceZones {
  const v = vdot(meters, seconds);
  const e = (f: number) => secPerKm(speedForCost(v * f));
  const pk = (minutes: number) => secPerKm(speedForEffort(v, minutes));
  const hm = equivalentTime(v, 21097.5);
  const mar = equivalentTime(v, 42195);
  const mile = equivalentTime(v, 1609.34);
  const T = pk(60), I = pk(12), R = secPerKm(1609.34 / (mile / 60));
  return {
    vdot: v,
    hmTime: hm,
    tenKTime: equivalentTime(v, 10000),
    zones: {
      E: [e(0.74), e(0.59)],
      M: [mar / 42.195 - 3, mar / 42.195 + 3],
      HM: [hm / 21.0975 - 3, hm / 21.0975 + 3],
      T: [T - 3, T + 3],
      I: [I - 3, I + 3],
      R: [R - 3, R + 3],
      MAX: null,
    },
  };
}

export const ZONE_LABEL: Record<Zone, string> = {
  E: 'Locker (E)', M: 'Marathontempo', HM: 'Halbmarathontempo', T: 'Schwelle (T)', I: 'Intervall (I)', R: 'Schnell (R)', MAX: 'Maximal',
};

export function paceText(z: Zone, p: PaceZones | null): string | null {
  if (z === 'MAX') return 'maximal, nach Gefühl';
  if (!p) return null;
  const r = p.zones[z];
  if (!r) return null;
  return `${fmtPace(r[0])}–${fmtPace(r[1])} /km`;
}

/** "54:07" oder "1:38:20" → Sekunden. */
export function parseTime(s: string): number | null {
  const t = s.trim();
  // Nur Ziffern (iPhone-Zahlentastatur ohne Doppelpunkt): 5407 → 54:07, 13500 → 1:35:00.
  if (/^\d{3,6}$/.test(t)) { const p = t.padStart(6, '0'); return parseTime(`${p.slice(0, 2)}:${p.slice(2, 4)}:${p.slice(4)}`); }
  const parts = t.replace(/[.,\s]+/g, ':').split(':').filter((x) => x !== '').map(Number);
  if (parts.some((x) => !Number.isFinite(x) || x < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1] || null;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2] || null;
  return null;
}
