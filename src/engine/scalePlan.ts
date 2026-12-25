import type { Exercise, PlanItem, PlanSession } from '../db/types';
import type { Readiness } from './readiness';
import { parseRange } from './loadPresets';
import { alternatives } from './swap';

/**
 * Skaliert eine Einheit auf Zeit, Ampel und Material (Nicks Vorgaben vom 23.12., Planungsregeln der App):
 * Krank/Antibiotika 0 %, Rot nur Mobility, Gelb −30 % Sätze ohne Sprung/Sprint/IK/Kontrast.
 * Zeit: erst fallen optionale Übungen weg, dann Sätze. Fehlt Material, kommt eine Übung mit Band oder Körpergewicht.
 */
export interface ScaledItem extends PlanItem { swappedFrom?: string }
export interface Scaled {
  items: ScaledItem[];
  /** Weggelassene Übungen mit kurzem Grund. */
  dropped: { exerciseId: string; why: string }[];
  /** Ganze Einheit fällt aus (krank, Rot). */
  blocked?: string;
  minutes: number;
}
export interface ScaleOpts {
  /** Zielzeit in Minuten (15/30/45), leer = volle Einheit. */
  minutes?: number;
  readiness?: Pick<Readiness, 'level' | 'noTraining'>;
  /** Material am aktuellen Ort; leer = alles da. */
  have?: Set<string>;
  /** Volle Dauer laut Plan, zum Kalibrieren der Schätzung. */
  planMinutes?: number;
}

const HARD = new Set(['plyo', 'sprint', 'ik', 'contrast']);
// Platz: Sprints gehen auch auf Wiese oder Weg; der Wochenplaner prüft den Ort selbst.
const SOFT = new Set(['bodyweight', 'mat', 'backpack', 'pitch', 'table', 'towel']);

/** Geschätzte Sekunden eines Planpunkts (Arbeit + Pausen). */
export function itemSeconds(i: PlanItem): number {
  const rest = /^\s*[–-]?\s*$|Gehpause|direkt/i.test(i.rest) ? 20 : (() => { const r = parseRange(i.rest); return r ? (r[0] + r[1]) / 2 : 60; })();
  const min = i.reps.match(/(\d+)(?:\s*[–-]\s*(\d+))?\s*Min/);
  const times = i.reps.match(/(\d+)\s*×\s*(\d+)\s*Min/);
  const work = times ? Number(times[1]) * Number(times[2]) * 60 + (Number(times[1]) - 1) * (parseRange(i.rest)?.[0] ?? 60)
    : min ? Number(min[2] ?? min[1]) * 60
    : /\d+\s*s\b/.test(i.reps) ? (parseRange(i.reps)?.[1] ?? 30) * (/je (Seite|Bein)/.test(i.reps) ? 2 : 1)
    : 40;
  return times || min ? work * Math.max(1, i.sets) : i.sets * (work + rest);
}
const total = (items: PlanItem[]) => items.reduce((n, i) => n + itemSeconds(i), 0) / 60;

export function scaleSession(session: PlanSession, exercises: Exercise[], o: ScaleOpts = {}): Scaled {
  const ex = new Map(exercises.map((e) => [e.id, e]));
  const dropped: Scaled['dropped'] = [];
  const level = o.readiness?.level;
  if (o.readiness?.noTraining || level === 'sick') return { items: [], dropped: [], blocked: 'Heute kein Training: erst gesund werden.', minutes: 0 };
  if (level === 'red') return { items: [], dropped: [], blocked: 'Ampel Rot: heute nur Mobility.', minutes: 0 };
  let items: ScaledItem[] = session.items.map((i) => ({ ...i }));

  // Material am Ort: Ersatz mit Band oder Körpergewicht
  if (o.have) {
    items = items.flatMap((i) => {
      const e = ex.get(i.exerciseId);
      if (!e || e.equipment.every((q) => SOFT.has(q) || o.have!.has(q))) return [i];
      const alt = alternatives(e, exercises, 'equipment', 5).find((a) => a.equipment.every((q) => SOFT.has(q) || o.have!.has(q)));
      if (alt) return [{ ...i, exerciseId: alt.id, swappedFrom: e.id }];
      dropped.push({ exerciseId: e.id, why: 'Material fehlt' });
      return [];
    });
  }
  // Gelb: keine Sprünge, Sprints, IK, Kontrast; −30 % Sätze
  if (level === 'yellow') {
    items = items.filter((i) => {
      const e = ex.get(i.exerciseId);
      const hard = (i.load && HARD.has(i.load)) || e?.impact === 'high';
      if (hard) dropped.push({ exerciseId: i.exerciseId, why: 'Gelb: nur bei Grün' });
      return !hard;
    }).map((i) => (i.load === 'warmup' || i.load === 'mobility' ? i : { ...i, sets: Math.max(1, Math.round(i.sets * 0.7)) }));
  }
  // Zeit: erst optionale Übungen (von hinten), dann Sätze
  const full = total(session.items);
  const k = o.planMinutes && full > 0 ? o.planMinutes / full : 1;
  const est = () => total(items) * k;
  if (o.minutes) {
    for (let n = items.length - 1; n >= 0 && est() > o.minutes; n--) {
      if (items[n].optional) { dropped.push({ exerciseId: items[n].exerciseId, why: 'optional' }); items.splice(n, 1); }
    }
    for (let guard = 0; guard < 20 && est() > o.minutes; guard++) {
      const cand = items.filter((i) => i.sets > (i.load === 'warmup' ? 1 : 2)).sort((a, b) => b.sets - a.sets)[0];
      if (!cand) break;
      cand.sets -= 1;
    }
    // Reicht es immer noch nicht: hintere Übungen weglassen (Pflicht-Blöcke vorne bleiben)
    for (let n = items.length - 1; n > 0 && est() > o.minutes * 1.15; n--) {
      if (items[n].load === 'warmup') continue;
      dropped.push({ exerciseId: items[n].exerciseId, why: 'keine Zeit' }); items.splice(n, 1);
    }
  }
  return { items, dropped, minutes: Math.round(est()) };
}
