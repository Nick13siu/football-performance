import type { CalendarEvent, CheckIn, Exercise, ItemLoad, Plan, PlanItem, SetLog, TeamLoad, Workout } from '../db/types';

/**
 * „Ich“-Figur (Nick, 24.12.): 18 Muskelgruppen, Ampel rein automatisch aus Vereinstraining/Spiel,
 * geloggten Übungen, abgehakten Videos, Läufen/Peloton/Garmin, Ski und Check-in. Nie von Hand.
 * Die Erholungszeiten sind eine Planungsregel der App (Nick: sehr hohe Belastung 48 h).
 */
export type MuscleId =
  | 'chest' | 'front_delts' | 'biceps' | 'forearms' | 'abs' | 'obliques' | 'hip_flexors' | 'adductors' | 'quads' | 'shins'
  | 'traps' | 'rear_delts' | 'lats' | 'triceps' | 'lower_back' | 'glutes' | 'hamstrings' | 'calves';

export interface MuscleInfo { id: MuscleId; name: string; view: 'front' | 'back'; diy: { kind: string; slot: string } }
export const MUSCLES: MuscleInfo[] = [
  { id: 'chest', name: 'Brust', view: 'front', diy: { kind: 'upper', slot: 'chest' } },
  { id: 'front_delts', name: 'Vordere Schulter', view: 'front', diy: { kind: 'upper', slot: 'shoulder' } },
  { id: 'biceps', name: 'Bizeps', view: 'front', diy: { kind: 'upper', slot: 'arms' } },
  { id: 'forearms', name: 'Unterarme', view: 'front', diy: { kind: 'upper', slot: 'arms' } },
  { id: 'abs', name: 'Bauch', view: 'front', diy: { kind: 'upper', slot: 'core' } },
  { id: 'obliques', name: 'Seitlicher Bauch', view: 'front', diy: { kind: 'upper', slot: 'rotation' } },
  { id: 'hip_flexors', name: 'Hüftbeuger', view: 'front', diy: { kind: 'upper', slot: 'flex' } },
  { id: 'adductors', name: 'Adduktoren / Leiste', view: 'front', diy: { kind: 'legs', slot: 'groin' } },
  { id: 'quads', name: 'Oberschenkel vorne', view: 'front', diy: { kind: 'legs', slot: 'single' } },
  { id: 'shins', name: 'Schienbein / Sprunggelenk', view: 'front', diy: { kind: 'legs', slot: 'calf' } },
  { id: 'traps', name: 'Nacken / oberer Rücken', view: 'back', diy: { kind: 'upper', slot: 'rear' } },
  { id: 'rear_delts', name: 'Hintere Schulter', view: 'back', diy: { kind: 'upper', slot: 'rear' } },
  { id: 'lats', name: 'Latissimus / Rücken', view: 'back', diy: { kind: 'upper', slot: 'back' } },
  { id: 'triceps', name: 'Trizeps', view: 'back', diy: { kind: 'upper', slot: 'arms' } },
  { id: 'lower_back', name: 'Unterer Rücken', view: 'back', diy: { kind: 'upper', slot: 'core' } },
  { id: 'glutes', name: 'Gesäß', view: 'back', diy: { kind: 'legs', slot: 'hinge' } },
  { id: 'hamstrings', name: 'Beinbeuger', view: 'back', diy: { kind: 'legs', slot: 'hinge' } },
  { id: 'calves', name: 'Waden', view: 'back', diy: { kind: 'legs', slot: 'calf' } },
];
export const MUSCLE_BY_ID = new Map(MUSCLES.map((m) => [m.id, m]));

export type Level = 'high' | 'medium' | 'low';
/** Planungsregel der App: Stunden bis „erholt“. Sehr hohe Belastung 48 h (Nick, 24.12.). */
export const RECOVERY_H: Record<Level, number> = { high: 48, medium: 36, low: 18 };
const RANK: Record<Level, number> = { low: 0, medium: 1, high: 2 };
const LEVELS: Level[] = ['low', 'medium', 'high'];
const down = (l: Level): Level | undefined => (l === 'low' ? undefined : LEVELS[RANK[l] - 1]);
const up = (l: Level): Level => LEVELS[Math.min(2, RANK[l] + 1)];

export interface Hit { muscle: MuscleId; level: Level; at: string; source: string }

const LEGS: MuscleId[] = ['quads', 'hamstrings', 'glutes', 'calves'];
const REAR = /face_pull|pull_apart|rear|reverse_fly|bent_over_raise|external_rotation|y_raise|band_row|seated_row|db_row|inverted_row/;
const OBLIQUE = /pallof|side_plank|woodchop|twist|russian|bicycle|oblique|side_bend|farmer|copenhagen/;
const SHIN = /tibialis|ankle|pogo|line_hops|balance/;

/** Alte Muskel-Kennungen der Übungen (content/muscleGroups.json) → Gruppen der Figur. */
export function mapMuscle(group: string, exerciseId = ''): MuscleId[] {
  switch (group) {
    case 'chest': return ['chest'];
    case 'shoulders': return REAR.test(exerciseId) ? ['rear_delts'] : ['front_delts'];
    case 'back': return REAR.test(exerciseId) ? ['traps', 'rear_delts'] : ['lats', 'traps'];
    case 'biceps': return ['biceps'];
    case 'triceps': return ['triceps'];
    case 'forearms': return ['forearms'];
    case 'abs': return OBLIQUE.test(exerciseId) ? ['obliques'] : ['abs'];
    case 'core': return OBLIQUE.test(exerciseId) ? ['obliques'] : ['abs', 'lower_back'];
    case 'glutes': return ['glutes'];
    case 'quads': return ['quads'];
    case 'hamstrings': return ['hamstrings'];
    case 'calves': return SHIN.test(exerciseId) ? ['calves', 'shins'] : ['calves'];
    case 'adductors': return ['adductors'];
    case 'hip_flexors': return ['hip_flexors'];
    case 'legs': return LEGS;
    default: return [];
  }
}

/** Stärke eines Planpunkts: Maximalkraft, Kontrast, Sprung, Sprint = hoch; Hypertrophie = mittel; Rest = leicht. */
function itemLevel(load?: ItemLoad, ex?: Exercise): Level {
  if (load === 'ik' || load === 'contrast' || load === 'plyo' || load === 'sprint') return 'high';
  if (load === 'hyp') return 'medium';
  if (load === 'iso' || load === 'ke' || load === 'warmup' || load === 'endurance') return 'low';
  if (ex?.impact === 'high' || ex?.legLoad === 'high') return 'high';
  return ex && ex.difficulty >= 3 ? 'medium' : 'low';
}

/** Treffer für eine Übung: Hauptmuskeln mit voller Stufe, Nebenmuskeln eine Stufe leichter. */
function exerciseHits(ex: Exercise, level: Level, at: string, source: string): Hit[] {
  const out: Hit[] = [];
  for (const g of ex.primary ?? []) for (const m of mapMuscle(g, ex.id)) out.push({ muscle: m, level, at, source });
  const sec = down(level);
  if (sec) for (const g of ex.secondary ?? []) for (const m of mapMuscle(g, ex.id)) out.push({ muscle: m, level: sec, at, source });
  if (ex.unit === 'run' || ex.id.includes('run')) for (const m of ['shins', 'hip_flexors'] as MuscleId[]) out.push({ muscle: m, level: 'low', at, source });
  return out;
}

export interface VideoTags { n: number; kind?: string; hard?: boolean; use: string[] }
/** Treffer eines Videos über die Muskel-Zuordnung der Playlist. */
export function videoHits(v: VideoTags, at: string, source: string): Hit[] {
  if (v.kind === 'mobility' || !v.kind) return [];
  const level: Level = v.hard ? 'high' : v.kind === 'zone2' ? 'low' : 'medium';
  const groups = v.use.filter((u) => u.startsWith('muscle:')).map((u) => u.slice(7));
  if (v.kind === 'zone2' || v.use.includes('running')) groups.push('legs');
  if (v.kind === 'core' && !groups.length) groups.push('abs', 'core');
  return [...new Set(groups.flatMap((g) => mapMuscle(g)))].map((muscle) => ({ muscle, level, at, source }));
}

export interface LoadInput {
  workouts: Workout[]; setLogs: SetLog[]; plans: Plan[]; exercises: Exercise[]; videos: VideoTags[];
  events: CalendarEvent[]; teamLoads: TeamLoad[]; now: Date;
}

/** Alle Belastungen der letzten 4 Tage als Treffer je Muskelgruppe. */
export function collectHits(inp: LoadInput): Hit[] {
  const since = inp.now.getTime() - 4 * 864e5;
  const exById = new Map(inp.exercises.map((e) => [e.id, e]));
  const planById = new Map(inp.plans.map((p) => [p.id, p]));
  const vidByN = new Map(inp.videos.map((v) => [v.n, v]));
  const logsBy = new Map<number, SetLog[]>();
  for (const l of inp.setLogs) if (l.done) logsBy.set(l.workoutId, [...(logsBy.get(l.workoutId) ?? []), l]);
  const hits: Hit[] = [];

  for (const w of inp.workouts) {
    const at = w.finishedAt; if (!at) continue;
    const t = new Date(at).getTime(); if (t < since || t > inp.now.getTime()) continue;
    const plan = w.planId ? planById.get(w.planId) : undefined;
    const session = plan?.sessions.find((s) => s.key === w.sessionKey);
    const bump = (l: Level) => ((w.rpe ?? 0) >= 8 ? up(l) : l);
    const src = w.title;
    const before = hits.length;
    // Video (abgehakt oder Basis eines Wochentrainings)
    const vn = w.planId?.startsWith('video:') ? Number(w.planId.slice(6)) : session?.video;
    const vid = vn != null ? vidByN.get(vn) : undefined;
    for (const v of [...(vid ? [vid] : []), ...(w.videos ?? []).map((n) => vidByN.get(n)).filter((x): x is VideoTags => !!x)]) hits.push(...videoHits(v, at, src).map((h) => ({ ...h, level: bump(h.level) })));
    // Übungen: geloggte Sätze zählen, sonst die Planpunkte
    const logs = w.id != null ? logsBy.get(w.id) ?? [] : [];
    const items: PlanItem[] = w.items ?? session?.items ?? [];
    const loggedIds = [...new Set(logs.map((l) => l.exerciseId))];
    const ids = loggedIds.length ? loggedIds : vid && w.planId?.startsWith('video:') ? [] : items.map((i) => i.exerciseId);
    for (const id of ids) {
      const ex = exById.get(id); if (!ex) continue;
      const it = items.find((i) => i.exerciseId === id);
      hits.push(...exerciseHits(ex, bump(itemLevel(it?.load, ex)), at, src));
    }
    // Freie Einheit ohne Übungsdaten (z. B. Skifahren, Fußball aus Garmin): Beinlast der Einheit
    if (hits.length === before && w.legLoad !== 'none') {
      const l: Level = w.legLoad === 'high' ? 'high' : w.legLoad === 'medium' ? 'medium' : 'low';
      for (const m of [...LEGS, 'adductors', 'shins'] as MuscleId[]) hits.push({ muscle: m, level: bump(l), at, source: src });
    }
  }

  // Vereinstraining und Spiel aus dem Kalender (Minuten und sRPE, wenn eingetragen)
  const tl = new Map(inp.teamLoads.map((x) => [x.eventId, x]));
  for (const e of inp.events) {
    if (e.type !== 'match' && e.type !== 'club_training') continue;
    const t = new Date(e.end).getTime(); if (t < since || t > inp.now.getTime()) continue;
    const x = e.id != null ? tl.get(e.id) : undefined;
    if (x && x.minutes === 0) continue;
    let level: Level = e.type === 'match' ? 'high' : 'medium';
    if (x) {
      const srpe = x.minutes * x.rpe;
      level = srpe >= 600 || x.rpe >= 8 ? 'high' : srpe >= 250 ? 'medium' : 'low';
    }
    const src = e.type === 'match' ? 'Spiel' : 'Vereinstraining';
    for (const m of [...LEGS, 'adductors', 'hip_flexors'] as MuscleId[]) hits.push({ muscle: m, level, at: e.end, source: src });
    const light = down(level);
    if (light) for (const m of ['shins', 'abs', 'obliques'] as MuscleId[]) hits.push({ muscle: m, level: light, at: e.end, source: src });
  }
  return hits;
}

export type Light = 'red' | 'yellow' | 'green';
export interface MuscleState { id: MuscleId; light: Light; /** Stunden bis Grün (0 = erholt). */ hoursLeft: number; last?: Hit }

/** Check-in verlängert die Erholung (Planungsregel): Muskelkater/Müdigkeit ≥ 4 oder < 6 h Schlaf +25 %, krank +50 %. */
export function recoveryFactor(c?: CheckIn): number {
  if (!c) return 1;
  if (c.illness && c.illness !== 'none') return 1.5;
  return (c.soreness ?? 0) >= 4 || (c.fatigue ?? 0) >= 4 || (c.sleepHours != null && c.sleepHours < 6) ? 1.25 : 1;
}

/** Ampel je Muskelgruppe: Rot in der ersten Hälfte der Erholungszeit, Gelb in der zweiten, danach Grün. Kühlt stündlich ab. */
export function muscleStates(hits: Hit[], now: Date, checkin?: CheckIn): Map<MuscleId, MuscleState> {
  const f = recoveryFactor(checkin);
  const out = new Map<MuscleId, MuscleState>();
  for (const m of MUSCLES) out.set(m.id, { id: m.id, light: 'green', hoursLeft: 0 });
  for (const h of hits) {
    const r = RECOVERY_H[h.level] * f;
    const age = (now.getTime() - new Date(h.at).getTime()) / 36e5;
    const left = Math.max(0, r - age);
    if (left <= 0) continue;
    const light: Light = age < r / 2 ? 'red' : 'yellow';
    const cur = out.get(h.muscle)!;
    if (left > cur.hoursLeft) out.set(h.muscle, { id: h.muscle, light: cur.light === 'red' || light === 'red' ? 'red' : light, hoursLeft: Math.ceil(left), last: h });
    else if (light === 'red' && cur.light !== 'red') out.set(h.muscle, { ...cur, light: 'red' });
  }
  return out;
}
