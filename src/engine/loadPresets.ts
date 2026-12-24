import type { Exercise, ItemLoad, MethodKey, Plan, PlanItem } from '../db/types';

/**
 * Belastungsvorlagen (Nicks Vorgaben vom 23.12.). Jede Übungsdosis und jeder Planpunkt hält sich daran.
 * Abweichungen stehen in EXCEPTIONS mit Grund.
 */
export type LoadKind = 'hyp' | 'ik' | 'contrast' | 'plyo' | 'sprint' | 'ke' | 'iso';

export interface LoadPreset {
  name: string;
  sets: [number, number];
  /** Pause in Sekunden (min, max). */
  rest: [number, number];
  reps: string;
  intensity: string;
  /** Kurzer Hinweis hinter ℹ️ (nur, wenn nötig). */
  info?: string;
}

export const PRESETS: Record<LoadKind, LoadPreset> = {
  hyp: { name: 'Hypertrophie', sets: [3, 4], rest: [60, 120], reps: '8–15 (bis 20)', intensity: 'RIR 1–2, Tempo 3-1-1-0', info: 'Pause 90–120 s bei großen Übungen, 60–90 s bei kleinen. Tempo 3-1-1-0 ist eine Planungsregel der App.' },
  ik: { name: 'Intramuskulär (IK)', sets: [3, 5], rest: [180, 240], reps: '3–5 oder 3–5 s maximal halten', intensity: 'schwerste saubere Variante', info: 'Lehrbuch-IK: 85–100 %, 1–5 Wdh., 3–5 Min. Pause. Mit 13 kg und Körpergewicht geht das nur einbeinig, mit Rucksack oder als Band-Isometrie (Planungsregel).' },
  contrast: { name: 'Kontrast', sets: [3, 4], rest: [150, 180], reps: '4–5 schwer + 20 s + 3 explosiv', intensity: 'Abbruch bei Tempoabfall', info: 'Echte Nachbelastungs-Steigerung zeigt sich meist erst nach 6–10 Min (Blazevich & Babault 2019). Mit 20 s ist das Kontrasttraining.' },
  plyo: { name: 'Sprung/Plyo', sets: [2, 5], rest: [120, 180], reps: 'max. 30–60 Kontakte pro Einheit', intensity: 'nur bei Grün, volle Qualität' },
  sprint: { name: 'Sprint', sets: [2, 4], rest: [60, 240], reps: '2–4 Sprints pro Block', intensity: 'nur bei Grün, maximal', info: 'Pause 1–2 Min pro 10 m Sprintstrecke.' },
  ke: { name: 'Kraftausdauer', sets: [2, 4], rest: [30, 60], reps: '15–30', intensity: 'zügig, saubere Technik' },
  iso: { name: 'Isometrie/Prehab', sets: [2, 3], rest: [45, 60], reps: '30–45 s halten oder 8–12 Wdh.', intensity: 'kontrolliert, schmerzfrei' },
};

/** Lauf-ABC, Technik und Aufwärm-Drills: keine Belastungsvorlage. */
export const DRILLS = new Set(['a_skip', 'b_skip', 'ankling', 'butt_kick', 'high_knee_run', 'pop_skip', 'wall_drill']);
const SPRINTS = new Set(['sprint_10', 'flying_sprint', 'half_kneeling_start', 'lunge_start', 'jumps_to_sprint', 'cod_505', 'decel_stick', 'cone_sprint_backpedal', 'rebounder_react']);
/** Kleine Übungen (eingelenkig oder kleine Muskeln) bekommen 60–90 s Pause, große 90–120 s. */
const SMALL_MUSCLES = new Set(['biceps', 'triceps', 'shoulders', 'forearms', 'calves', 'abs', 'core', 'adductors', 'hip_flexors']);
const ISOLATION = new Set(['band_chest_fly', 'band_pull_apart', 'band_face_pull', 'band_straight_arm_pulldown', 'band_donkey_kick', 'band_hip_abduction', 'band_hip_adduction', 'band_standing_kickback', 'band_hamstring_curl', 'scapular_pullup', 'band_bent_over_raise']);

/** Begründete Ausnahmen (Übung:Methode → Grund). */
export const EXCEPTIONS: Record<string, string> = {
  'nordic:p': 'Protokoll nach van der Horst 2015',
  'copenhagen:p': 'Stufen nach Harøy 2019',
  'cluster_pullup:h': 'Cluster: Mini-Sätze mit kurzer Pause',
  'cluster_pullup:i': 'Cluster: Mini-Sätze mit kurzer Pause',
  'farmer_carry:h': 'Tragen: Strecke statt Wdh.',
  'dead_hang:h': 'Hängen: Zeit statt Wdh.',
};

export function isSmall(ex: Pick<Exercise, 'id' | 'primary'>) {
  return ISOLATION.has(ex.id) || ex.primary.every((m) => SMALL_MUSCLES.has(m));
}

/** Welche Vorlage gilt für eine Übungsmethode? null = keine (Ausdauer, Mobility, Drills). */
export function kindFor(ex: Pick<Exercise, 'id' | 'impact'>, m: MethodKey): LoadKind | null {
  if (m === 'h') return 'hyp';
  if (m === 'i') return 'ik';
  if (m === 'p') return 'iso';
  if (m === 'c') return 'ke';
  if (m === 'e') return DRILLS.has(ex.id) ? null : SPRINTS.has(ex.id) ? 'sprint' : 'plyo';
  return null;
}

/** Pause aus Text in Sekunden: "60–90 s", "2–3 Min", "1,5 Min" → [min, max]. */
export function parseRange(text: string): [number, number] | null {
  const m = text.match(/(\d+(?:,\d+)?)(?:\s*[–-]\s*(\d+(?:,\d+)?))?\s*(s|Min)?/i);
  if (!m) return null;
  const f = /min/i.test(m[3] ?? '') ? 60 : 1;
  const a = Number(m[1].replace(',', '.')) * f;
  const b = Number((m[2] ?? m[1]).replace(',', '.')) * f;
  return [Math.round(a), Math.round(b)];
}

/** Rest in Sekunden passend zur Vorlage (große/kleine Übung bei Hypertrophie). */
export function restFor(ex: Pick<Exercise, 'id' | 'primary'>, kind: LoadKind): [number, number] {
  if (kind === 'hyp') return isSmall(ex) ? [60, 90] : [90, 120];
  return PRESETS[kind].rest;
}

/** Prüft eine Dosis gegen die Vorlage. Rückgabe: Liste der Abweichungen (leer = passt). */
export function checkDose(ex: Pick<Exercise, 'id' | 'primary' | 'impact'>, m: MethodKey, d: { sets: string; reps: string; rest: string }): string[] {
  const kind = kindFor(ex, m);
  if (!kind || EXCEPTIONS[`${ex.id}:${m}`]) return [];
  const out: string[] = [];
  const p = PRESETS[kind];
  const s = parseRange(d.sets);
  if (!s || s[0] < p.sets[0] || s[1] > p.sets[1]) out.push(`Sätze ${d.sets} statt ${p.sets.join('–')}`);
  const r = parseRange(d.rest);
  const want = restFor(ex, kind);
  if (!r || r[0] < want[0] || r[1] > want[1]) out.push(`Pause ${d.rest} statt ${want[0]}–${want[1]} s`);
  const reps = parseRange(d.reps);
  // Klimmzug-Varianten ab 5 Wdh.: das Körpergewicht ist die Last (Planungsregel).
  const minReps = /pullup|chinup/.test(ex.id) ? 5 : 8;
  // Liegestütze ohne Zusatzgewicht: höheres Volumen bis 25 Wdh. (Nick, 24.12.; Kikuchi & Nakazato 2017: bis zum Versagen ähnlich wirksam wie Bankdrücken).
  const maxReps = /pushup/.test(ex.id) ? 25 : 20;
  if (kind === 'hyp' && reps && !/\d\s*(s|m)\b/.test(d.reps) && (reps[0] < minReps || reps[1] > maxReps)) out.push(`Wdh. ${d.reps} außerhalb ${minReps}–${maxReps}`);
  if (kind === 'ik' && reps && (reps[0] < 3 || reps[1] > 5)) out.push(`Wdh. ${d.reps} statt 3–5`);
  return out;
}

/** Reihenfolge-Garantie: Aufwärmen → Speed/Sprung → IK → Explosiv → Kraft → Ausdauer → Prehab → Mobility. */
export const BLOCK_ORDER: Record<ItemLoad, number> = { warmup: 0, sprint: 1, plyo: 1, ik: 2, contrast: 3, hyp: 4, ke: 4, endurance: 5, iso: 6, mobility: 7 };

const numReps = (reps: string) => { const r = parseRange(reps); return r ? r[1] : 0; };
/** Bodenkontakte eines Planpunkts (Sprung/Plyo und Kontrast-Sprünge). */
export function contactsOf(i: PlanItem, ex?: Pick<Exercise, 'impact'>): number {
  if (i.load !== 'plyo' && !(i.load === 'contrast' && (i.contacts || ex?.impact === 'high'))) return 0;
  const per = i.contacts ?? numReps(i.reps) * (/je (Bein|Seite)/.test(i.reps) ? 2 : 1);
  return per * i.sets;
}

/** Prüft einen Planpunkt gegen seine Vorlage. Leere Liste = passt. */
export function checkItem(i: PlanItem, next?: PlanItem): string[] {
  const load = i.load;
  if (!load || load === 'warmup' || load === 'endurance' || load === 'mobility') return [];
  if (EXCEPTIONS[`${i.exerciseId}:p`] || EXCEPTIONS[`${i.exerciseId}:h`]) return [];
  const p = PRESETS[load];
  const out: string[] = [];
  if (i.sets < p.sets[0] || i.sets > p.sets[1]) out.push(`${i.sets} Sätze statt ${p.sets.join('–')}`);
  const r = parseRange(i.rest);
  // Kontrast: schwere Übung mit 20 s Pause, direkt danach die explosive.
  if (load === 'contrast' && r && r[1] <= 30) { if (next?.load !== 'contrast') out.push('Kontrast ohne explosive Folgeübung'); return out; }
  if (!r || r[0] < p.rest[0] || r[1] > p.rest[1]) out.push(`Pause ${i.rest} statt ${p.rest[0]}–${p.rest[1]} s`);
  return out;
}

/** Alle Abweichungen eines Plans (Vorlage, Reihenfolge, Bodenkontakte). */
export function checkPlan(plan: Plan, exercises: Map<string, Pick<Exercise, 'impact'>>): string[] {
  if (plan.presetExempt || plan.hidden || plan.group) return [];
  const out: string[] = [];
  for (const s of plan.sessions) {
    let last = -1, contacts = 0;
    s.items.forEach((i, n) => {
      const tag = `${plan.id}/${s.key}/${i.exerciseId}`;
      if (!i.load) { out.push(`${tag}: ohne Block`); return; }
      for (const e of checkItem(i, s.items[n + 1])) out.push(`${tag}: ${e}`);
      const o = BLOCK_ORDER[i.load];
      if (o < last) out.push(`${tag}: Reihenfolge`);
      last = Math.max(last, o);
      contacts += contactsOf(i, exercises.get(i.exerciseId));
    });
    if (contacts > 60) out.push(`${plan.id}/${s.key}: ${contacts} Bodenkontakte (max. 60)`);
  }
  return out;
}
