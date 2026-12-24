import type { CheckIn } from '../db/types';
import type { Readiness } from './readiness';
import type { Light, MuscleId } from './muscleLoad';

/**
 * Match-Readiness (Nick, 24.12.): ein Ring 0–100 aus vorhandenen App-Daten.
 * Alle Gewichte, Punkte und Schwellen sind Planungsregeln der App – keine medizinische Messung.
 * Wiederverwendet: Check-in-Ampel (assessReadiness), Ruhepuls-Abweichung (restingHrDelta, +7-Regel),
 * Muskelstatus (muscleStates) und Abstand zur letzten harten Beinbelastung (hoursSinceHardLegs).
 */
export type ReadyState = 'ready' | 'moderate' | 'rest' | 'pause';
export const READY_LABEL: Record<ReadyState, string> = { ready: 'Bereit', moderate: 'Mäßig', rest: 'Schonen', pause: 'Pause' };
export type PartId = 'checkin' | 'hr' | 'muscles' | 'load';
export interface ReadyPart { id: PartId; label: string; score: number | null; value: string }
export interface MatchReadiness { state: ReadyState; score: number | null; label: string; provisional: boolean; parts: ReadyPart[]; cap?: string }

/** Gewichte (Planungsregel der App). Fehlt ein Teil, werden die übrigen hochgerechnet. */
export const WEIGHTS: Record<PartId, number> = { checkin: 0.4, hr: 0.15, muscles: 0.2, load: 0.25 };
/** Schwellen (Planungsregel der App). */
export const THRESHOLDS = { ready: 75, moderate: 45, capYellow: 69, capRed: 39 } as const;
/** Bein- und Hüftmuskeln zählen beim Spiel doppelt (Planungsregel der App). */
const MATCH_MUSCLES: MuscleId[] = ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'hip_flexors', 'shins'];

export interface ReadinessInput {
  /** Ampel aus dem Check-in (bzw. Antibiotika-Sperre ohne Check-in). */
  readiness?: Readiness;
  checkin?: CheckIn;
  /** Ruhepuls heute minus 14-Tage-Schnitt (null = zu wenig Werte). */
  hrDelta?: number | null;
  muscles?: Map<MuscleId, { light: Light }>;
  hoursSinceHardLegs?: number;
  /** Letzte Vereinseinheit/Spiel: Session-RPE (Minuten × Anstrengung) und Stunden seitdem. */
  lastTeam?: { srpe: number; hoursAgo: number };
  daysSinceMatch?: number;
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
/** Lineare Stützstellen [x, y], aufsteigend nach x. */
const interp = (x: number, pts: [number, number][]) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0); }
  return pts[pts.length - 1][1];
};
const scale5 = (v: number, good: 'high' | 'low') => (good === 'high' ? (v - 1) / 4 : (5 - v) / 4) * 100;

export function checkinScore(c: CheckIn): number | null {
  const s: number[] = [];
  if (c.sleepHours !== undefined) s.push(interp(c.sleepHours, [[4, 10], [5, 35], [6, 60], [7, 85], [8, 100]]));
  if (c.sleepQuality !== undefined) s.push(scale5(c.sleepQuality, 'high'));
  if (c.fatigue !== undefined) s.push(scale5(c.fatigue, 'low'));
  if (c.soreness !== undefined) s.push(scale5(c.soreness, 'low'));
  if (c.wellbeing !== undefined) s.push(scale5(c.wellbeing, 'high'));
  return s.length ? clamp(s.reduce((a, b) => a + b, 0) / s.length) : null;
}

/** Ruhepuls: bis +2 voll, ab +7 (Regel aus dem Check-in) deutlich weniger, ab +10 kaum Punkte. */
export const hrScore = (delta: number) => clamp(interp(delta, [[2, 100], [7, 40], [10, 15], [15, 0]]));

export function muscleScore(m: Map<MuscleId, { light: Light }>): number | null {
  let sum = 0, w = 0;
  for (const [id, st] of m) { const k = MATCH_MUSCLES.includes(id) ? 2 : 1; sum += k * (st.light === 'green' ? 1 : st.light === 'yellow' ? 0.5 : 0); w += k; }
  return w ? clamp((sum / w) * 100) : null;
}

export function loadScore(i: Pick<ReadinessInput, 'hoursSinceHardLegs' | 'lastTeam' | 'daysSinceMatch'>): number | null {
  if (i.hoursSinceHardLegs === undefined && !i.lastTeam && i.daysSinceMatch === undefined) return null;
  let s = i.hoursSinceHardLegs === undefined ? 100 : interp(i.hoursSinceHardLegs, [[6, 20], [24, 45], [48, 80], [72, 100]]);
  if (i.lastTeam && i.lastTeam.hoursAgo <= 24) s -= i.lastTeam.srpe >= 600 ? 20 : i.lastTeam.srpe >= 400 ? 10 : 0;
  if (i.daysSinceMatch === 1) s = Math.min(s, 50); // MD+1
  return clamp(s);
}

export const stateFor = (score: number): ReadyState => (score >= THRESHOLDS.ready ? 'ready' : score >= THRESHOLDS.moderate ? 'moderate' : 'rest');

export function calculateReadiness(i: ReadinessInput): MatchReadiness {
  const c = i.checkin;
  const lights = i.muscles ? [...i.muscles.values()] : [];
  const parts: ReadyPart[] = [
    { id: 'checkin', label: 'Check-in & Schlaf', score: c ? checkinScore(c) : null, value: c ? (c.sleepHours !== undefined ? `${String(c.sleepHours).replace('.', ',')} h Schlaf` : 'erfasst') : 'offen' },
    { id: 'hr', label: 'Ruhepuls', score: i.hrDelta == null ? null : hrScore(i.hrDelta), value: i.hrDelta == null ? 'keine Daten' : `${i.hrDelta >= 0 ? '+' : '−'}${Math.abs(Math.round(i.hrDelta))} bpm` },
    { id: 'muscles', label: 'Muskeln', score: i.muscles ? muscleScore(i.muscles) : null, value: i.muscles ? `${lights.filter((x) => x.light === 'red').length} rot · ${lights.filter((x) => x.light === 'yellow').length} gelb` : 'keine Daten' },
    { id: 'load', label: 'Letzte Belastung', score: loadScore(i), value: i.daysSinceMatch === 1 ? 'Tag nach dem Spiel' : i.hoursSinceHardLegs !== undefined ? `vor ${i.hoursSinceHardLegs} h hart` : i.lastTeam ? `vor ${i.lastTeam.hoursAgo} h` : 'keine Daten' },
  ];
  const provisional = !c;
  // Krank oder Antibiotika: Pause, keine Prozentzahl.
  if (i.readiness?.noTraining || i.readiness?.level === 'sick') return { state: 'pause', score: null, label: READY_LABEL.pause, provisional, parts, cap: 'Krank oder Antibiotika: Pause.' };
  const have = parts.filter((p) => p.score !== null);
  if (!have.length) return { state: 'moderate', score: null, label: 'Keine Daten', provisional: true, parts };
  const wsum = have.reduce((a, p) => a + WEIGHTS[p.id], 0);
  let score = clamp(have.reduce((a, p) => a + WEIGHTS[p.id] * p.score!, 0) / wsum);
  let cap: string | undefined;
  if (i.readiness?.level === 'red' && score > THRESHOLDS.capRed) { score = THRESHOLDS.capRed; cap = 'Check-in rot: höchstens 39.'; }
  else if (i.readiness?.level === 'yellow' && score > THRESHOLDS.capYellow) { score = THRESHOLDS.capYellow; cap = 'Check-in gelb: höchstens 69.'; }
  const state = stateFor(score);
  return { state, score, label: READY_LABEL[state], provisional, parts, cap };
}
