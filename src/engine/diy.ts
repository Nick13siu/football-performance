import type { PlanDay } from './weekPlan';
import type { Exercise, ItemLoad, MethodKey, PlanItem } from '../db/types';
import { DRILLS, kindFor } from './loadPresets';
import type { BudgetKind, WeekMode } from './phase';

/**
 * Baukasten „DIY“ (Nick, 23.12.): feste Bereiche, Übungen frei wählbar aus dem vorhandenen Pool.
 * Zuordnung der Übungen zu den Bereichen = Planungsregel der App.
 */
export type DiyKind = BudgetKind;
/** Sichtbare DIY-Arten; Rumpf steckt im Oberkörper (Nick, 24.12.), /training/diy/core bleibt erreichbar. */
export const DIY_KINDS: DiyKind[] = ['upper', 'speed', 'legs', 'prehab', 'zone2'];
export const DIY_TITLE: Record<DiyKind, string> = { upper: 'Oberkörper DIY', legs: 'Beine DIY', core: 'Rumpf DIY', speed: 'Intensiv DIY', prehab: 'Schutz DIY', zone2: 'Laufen & Peloton DIY' };
export const isDiyKind = (k: string | undefined): k is DiyKind => !!k && (DIY_KINDS as string[]).includes(k);
/** Reihenfolge in ids = Wirksamkeit laut App (Nick, 24.12.: „Die effektiveren haben Vorrang“): belastbare Grundübungen zuerst, Band-Varianten danach. Planungsregel der App. */
export interface DiySlot { id: string; name: string; optional?: boolean; ids: string[]; muscles: string[]; side?: 'push' | 'pull' }

export const DIY_SLOTS: Record<DiyKind, DiySlot[]> = {
  upper: [
    { id: 'chest', name: 'Brust / Druck horizontal', side: 'push', muscles: ['chest'], ids: ['weighted_pushup', 'deficit_pushup', 'pushup', 'feet_elevated_pushup', 'db_floor_press', 'band_pushup', 'band_chest_press', 'band_chest_fly', 'plyo_pushup'] },
    { id: 'back', name: 'Rücken / Zug', side: 'pull', muscles: ['back'], ids: ['weighted_pullup', 'pullup', 'chinup', 'db_row', 'negative_pullup', 'inverted_row', 'band_assisted_pullup', 'band_row', 'band_seated_row', 'band_single_arm_pulldown', 'band_lat_pull_hinged', 'band_straight_arm_pulldown', 'towel_row', 'towel_pulldown_iso'] },
    { id: 'shoulder', name: 'Schultern / Druck vertikal', side: 'push', muscles: ['shoulders'], ids: ['db_shoulder_press', 'pike_pushup', 'db_lateral_raise', 'band_shoulder_press', 'band_front_lateral_raise', 'push_press'] },
    { id: 'rear', name: 'Hintere Schulter / Haltung', side: 'pull', muscles: [], ids: ['band_face_pull', 'band_bent_over_raise', 'band_pull_apart', 'band_external_rotation', 'scapular_pullup', 'dead_hang', 'prone_ytw', 'towel_pull_apart'] },
    { id: 'arms', name: 'Arme (Bizeps / Trizeps)', optional: true, muscles: ['biceps', 'triceps'], ids: ['chinup', 'close_pushup', 'db_curl', 'db_overhead_ext', 'band_curl', 'band_triceps_pushdown', 'band_triceps_kickback', 'band_overhead_ext'] },
    // Rumpf gehört zum Oberkörper-DIY (Nick, 24.12.: Core-DIY zu Oberkörper hinzufügen).
    { id: 'core', name: 'Rumpf vorne / Anti-Streckung', muscles: ['abs'], ids: ['ab_wheel', 'ab_wheel_pause', 'long_lever_plank', 'dead_bug', 'hollow_hold', 'plank', 'mountain_climber'] },
    { id: 'rotation', name: 'Rumpf Anti-Rotation', muscles: ['core'], ids: ['band_pallof_press', 'ab_wheel_oblique', 'band_reverse_woodchop', 'band_twist', 'farmer_carry'] },
    { id: 'side', name: 'Rumpf seitlich', optional: true, muscles: [], ids: ['side_plank', 'side_plank_crunch', 'band_side_bend'] },
    { id: 'flex', name: 'Bauch / Hüftbeuger', optional: true, muscles: [], ids: ['hanging_knee_raise', 'band_kneeling_crunch', 'band_reverse_crunch', 'flutter_kick', 'toe_touch', 'band_bicycle', 'band_russian_twist'] },
  ],
  legs: [
    { id: 'single', name: 'Einbeinig / Quad', muscles: ['quads'], ids: ['bss', 'reverse_lunge', 'step_up', 'step_down', 'band_lunge', 'split_jump', 'skater_hop'] },
    { id: 'hinge', name: 'Hüfte / Beinbeuger', muscles: ['hamstrings', 'glutes'], ids: ['nordic', 'sl_rdl', 'db_rdl', 'sl_hip_thrust', 'band_hamstring_curl', 'band_pull_through'] },
    { id: 'groin', name: 'Leiste / Adduktoren', muscles: ['adductors'], ids: ['copenhagen', 'band_hip_adduction', 'band_lateral_walk'] },
    { id: 'calf', name: 'Wade / Soleus / Sprunggelenk', muscles: ['calves'], ids: ['sl_calf_raise', 'soleus_raise', 'tibialis_raise', 'ankle_balance', 'ankle_balance_ball', 'band_calf_press', 'pogo', 'line_hops'] },
    { id: 'knee', name: 'Knie-Isometrie', optional: true, muscles: [], ids: ['spanish_squat', 'wall_sit'] },
  ],
  core: [
    { id: 'front', name: 'Vorne / Anti-Streckung', muscles: ['abs'], ids: ['ab_wheel', 'ab_wheel_pause', 'long_lever_plank', 'dead_bug', 'hollow_hold', 'plank', 'mountain_climber'] },
    { id: 'rotation', name: 'Anti-Rotation', muscles: ['core'], ids: ['band_pallof_press', 'ab_wheel_oblique', 'band_reverse_woodchop', 'band_twist', 'farmer_carry'] },
    { id: 'side', name: 'Seitlich', muscles: [], ids: ['side_plank', 'side_plank_crunch', 'band_side_bend'] },
    { id: 'flex', name: 'Bauch / Hüftbeuger', optional: true, muscles: [], ids: ['hanging_knee_raise', 'band_kneeling_crunch', 'band_reverse_crunch', 'flutter_kick', 'toe_touch', 'band_bicycle', 'band_russian_twist'] },
  ],
  speed: [
    { id: 'tech', name: 'Lauf-ABC / Technik', muscles: [], ids: ['a_skip', 'b_skip', 'ankling', 'pop_skip', 'high_knee_run', 'butt_kick', 'wall_drill'] },
    { id: 'accel', name: 'Antritt', muscles: [], ids: ['half_kneeling_start', 'lunge_start', 'rebounder_react', 'sprint_10'] },
    { id: 'cod', name: 'Abbremsen / Richtungswechsel', muscles: [], ids: ['decel_stick', 'cone_sprint_backpedal', 'cod_505'] },
    { id: 'jump', name: 'Sprung / Reaktivkraft', optional: true, muscles: [], ids: ['pogo', 'line_hops', 'cmj', 'squat_jump', 'box_jump', 'broad_jump', 'lateral_bound', 'drop_jump'] },
    { id: 'top', name: 'Top-Speed', optional: true, muscles: [], ids: ['strides', 'flying_sprint'] },
    { id: 'hiit', name: 'HIIT ohne Gerät', optional: true, muscles: [], ids: ['navy_seal_burpee', 'mountain_climber'] },
  ],
  prehab: [
    { id: 'knee', name: 'Knie', muscles: ['quads', 'glutes'], ids: ['spanish_squat', 'wall_sit', 'step_down'] },
    { id: 'ankle', name: 'Sprunggelenk / Balance', muscles: [], ids: ['ankle_balance', 'ankle_balance_ball', 'tibialis_raise', 'soleus_raise'] },
    { id: 'groin', name: 'Leiste / Adduktoren', muscles: ['adductors'], ids: ['copenhagen', 'band_hip_adduction', 'band_lateral_walk'] },
    { id: 'ham', name: 'Beinbeuger', muscles: ['hamstrings'], ids: ['nordic', 'band_hamstring_curl'] },
    { id: 'shoulder', name: 'Schulter', optional: true, muscles: [], ids: ['band_external_rotation', 'band_face_pull', 'band_pull_apart'] },
  ],
  zone2: [
    { id: 'main', name: 'Ausdauer', muscles: [], ids: ['peloton_zone2', 'easy_run', 'fartlek', 'tempo_run', 'peloton_4x4', 'int_4x4', 'peloton_15_15', 'int_15_15', 'rsa_sprints'] },
    { id: 'hiit', name: 'HIIT ohne Gerät', optional: true, muscles: [], ids: ['navy_seal_burpee', 'mountain_climber'] },
    { id: 'strides', name: 'Steigerungsläufe', optional: true, muscles: [], ids: ['strides'] },
    { id: 'cool', name: 'Ausrollen / Lockern', optional: true, muscles: [], ids: ['peloton_recovery', 'roll_calves', 'roll_quads', 'roll_hamstrings'] },
  ],
};
/** DIY-Arten mit Videos; welches Video passt, steht je Video in playlistPicks.json (Feld diy). */
export const DIY_VIDEO_KINDS: Record<DiyKind, string[]> = { upper: ['upper', 'core'], legs: ['legs'], core: ['core'], speed: ['speed'], prehab: ['legs'], zone2: ['zone2'] };
/** Passt das Video zu dieser DIY-Art? Nur die je Video geprüfte Zuordnung zählt (Nick, 24.12.: keine Hüft-Stabilität im Oberkörper). */
export const videoFits = (kind: DiyKind, v: DiyVideo) => (v.diy ?? []).includes(kind === 'core' ? 'upper' : kind);

/** Material, das überall geht (wie in scalePlan). */
// Tisch und Handtuch gibt es überall (Nick, 25.12.: alle möglichen Übungen freischalten).
const SOFT = new Set(['bodyweight', 'mat', 'backpack', 'pitch', 'table', 'towel']);
/** Schwere Sprünge: in der Saison nicht im Beine-DIY (Nick, 23.12.). */
export const isJump = (e: Pick<Exercise, 'impact'>) => e.impact === 'high';
const HARD_CARDIO = new Set(['peloton_4x4', 'peloton_15_15', 'int_4x4', 'int_15_15', 'rsa_sprints', 'tempo_run']);
/** In der Saison hinten einsortiert und nicht im Coach-Vorschlag. Wählbar bleibt alles (Nick, 24.12.: harte Beinkraft auch in der Saison, wenn es passt). */
export function seasonBlocked(kind: DiyKind, e: Pick<Exercise, 'id' | 'impact' | 'legLoad'>): boolean {
  if (kind === 'legs') return isJump(e);
  // Intensiv darf auch mit Sprüngen sein (Nick, 24.12. 22:52).
  if (kind === 'zone2') return e.legLoad === 'high' || HARD_CARDIO.has(e.id);
  return false;
}

/** Übungen eines Bereichs: Material am Ort (have, fehlt = alles); in der Saison harte Reize ans Ende. */
export function slotExercises(kind: DiyKind, slot: DiySlot, exercises: Exercise[], have: Set<string> | undefined, mode: WeekMode): Exercise[] {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  return slot.ids.map((id) => byId.get(id)).filter((e): e is Exercise => !!e)
    .filter((e) => !have || e.equipment.every((q) => SOFT.has(q) || have.has(q)))
    .map((e, i) => ({ e, i, late: mode === 'season' && seasonBlocked(kind, e) })).sort((a, b) => Number(a.late) - Number(b.late) || a.i - b.i).map((x) => x.e);
}

const PREF: Record<DiyKind, string[]> = { upper: ['h', 'c', 'p', 'i'], legs: ['h', 'p', 'c', 'e', 'i'], core: ['c', 'h', 'p', 'i'], speed: ['e'], prehab: ['p', 'h', 'c', 'i'], zone2: ['r'] };
/** Satz-/Wdh.-Vorschlag aus der Übung (Dosierung der App). */
export function diyItem(kind: DiyKind, e: Exercise): PlanItem {
  const key = PREF[kind].find((k) => (e.methods as Record<string, unknown>)[k]) ?? Object.keys(e.methods)[0];
  const d = (e.methods as Record<string, { sets: string; reps: string; rest: string }>)[key];
  const sets = Number(String(d?.sets ?? '3').match(/\d+/)?.[0] ?? 3);
  if (key === 'r') return { exerciseId: e.id, sets: Math.max(1, sets), reps: d?.reps ?? '', rest: d?.rest ?? '', load: 'endurance' };
  if (key === 'e' && DRILLS.has(e.id)) return { exerciseId: e.id, sets: Math.max(1, sets), reps: d?.reps ?? '', rest: d?.rest ?? '', load: 'warmup' };
  const load = (kindFor(e, key as MethodKey) ?? 'iso') as ItemLoad;
  return { exerciseId: e.id, sets: Math.max(2, Math.min(4, sets)), reps: d?.reps ?? '', rest: d?.rest ?? '', load };
}

/** Auswahl je Bereich: Übung oder Video aus der Playlist. */
export type DiyPick = { type: 'ex'; id: string } | { type: 'video'; n: number };
export type DiySelection = Record<string, DiyPick | undefined>;

/** Welche Bereiche ein Video abdeckt (über die Muskel-Zuordnung der Playlist). */
export function videoSlots(kind: DiyKind, use: string[]): string[] {
  if (kind === 'zone2') return use.includes('running') ? ['main'] : [];
  if (kind === 'prehab' && !use.some((u) => ['fifa11_part2', 'ankle_stability', 'symptom:knee'].includes(u))) return [];
  const m = new Set(use.filter((u) => u.startsWith('muscle:')).map((u) => u.slice(7)));
  return DIY_SLOTS[kind].filter((s) => s.muscles.some((x) => m.has(x))).map((s) => s.id);
}

/** Push-Übergewicht: mehr Druck- als Zugbereiche gewählt (Planungsregel der App). */
export function pushHeavy(sel: DiySelection, covered: Set<string>): boolean {
  const slots = DIY_SLOTS.upper;
  const has = (id: string) => !!sel[id] || covered.has(id);
  const push = slots.filter((s) => s.side === 'push' && has(s.id)).length;
  const pull = slots.filter((s) => s.side === 'pull' && has(s.id)).length;
  return push > pull;
}

/** Wie viele Möglichkeiten je Bereich sichtbar sind (Nick, 24.12.: 3 je Muskelgruppe). */
export const TOP_N = 3;

export interface DiyVideo { n: number; kind?: string; use: string[]; min?: number; hard?: boolean; /** DIY-Arten, zu denen das Video passt (je Video geprüft). */ diy?: string[] }
/** Rahmen (Nick, 24.12.): 1 langes Video (ab 25 Min) oder 2 kurze (bis 20 Min). */
export type FrameMode = 'long' | 'short' | 'none';
export const isLong = (v: DiyVideo) => (v.min ?? 0) >= 25;
export const isShort = (v: DiyVideo) => (v.min ?? 0) > 0 && (v.min ?? 0) <= 20;

/** Bereiche, die die gewählten Videos abdecken. */
export function coveredSlots(kind: DiyKind, videos: DiyVideo[]): Set<string> {
  return new Set(videos.flatMap((v) => videoSlots(kind, v.use)));
}

/** Videos für den Rahmen: passende Art, Material ok, nach Abdeckung der Pflichtbereiche; in der Saison harte hinten. */
export function frameVideos(kind: DiyKind, all: DiyVideo[], mode: FrameMode, ok: (v: DiyVideo) => boolean, season: boolean): DiyVideo[] {
  if (mode === 'none') return [];
  const req = DIY_SLOTS[kind].filter((s) => !s.optional).map((s) => s.id);
  return all
    .filter((v) => videoFits(kind, v) && (mode === 'long' ? isLong(v) : isShort(v)) && ok(v))
    .map((v, i) => ({ v, i, cov: videoSlots(kind, v.use).filter((id) => req.includes(id)).length, late: season && !!v.hard }))
    .sort((a, b) => Number(a.late) - Number(b.late) || b.cov - a.cov || Math.abs((a.v.min ?? 0) - (mode === 'long' ? 32 : 15)) - Math.abs((b.v.min ?? 0) - (mode === 'long' ? 32 : 15)) || a.i - b.i)
    .map((x) => x.v);
}

/** Lücken: Pflichtbereiche, die kein gewähltes Video abdeckt. */
export function gapSlots(kind: DiyKind, videos: DiyVideo[]): DiySlot[] {
  const cov = coveredSlots(kind, videos);
  return DIY_SLOTS[kind].filter((s) => !cov.has(s.id));
}

/** DIY nach Dauer (Nick, 24.12.): zuerst die Zeit, dann 3 Videos, dann Ergänzungen. */
export const DURATIONS = [10, 15, 20, 25, 30, 45] as const;
/** Planungsregel der App: eine Ergänzungsübung braucht mit Pausen etwa 6 Minuten. */
export const MIN_PER_EXERCISE = 6;

/** Videos, die in die gewählte Dauer passen: Art, Material, Abdeckung; ähnlich lang wie der Videoanteil zuerst, in der Saison harte hinten. */
export function durationVideos(kind: DiyKind, all: DiyVideo[], minutes: number, ok: (v: DiyVideo) => boolean, season: boolean): DiyVideo[] {
  const req = DIY_SLOTS[kind].filter((s) => !s.optional).map((s) => s.id);
  // Videoanteil: kurze Einheiten fast ganz Video, längere lassen Platz für Ergänzungen.
  const target = minutes <= 15 ? minutes : Math.round(minutes * 0.66);
  return all
    .filter((v) => videoFits(kind, v) && (v.min ?? 0) > 0 && (v.min ?? 0) <= minutes && ok(v))
    .map((v, i) => ({ v, i, cov: videoSlots(kind, v.use).filter((id) => req.includes(id)).length, late: season && !!v.hard, fit: Math.abs((v.min ?? 0) - target) }))
    .sort((a, b) => Number(a.late) - Number(b.late) || Math.floor(a.fit / 6) - Math.floor(b.fit / 6) || b.cov - a.cov || a.i - b.i)
    .map((x) => x.v);
}

/** Wie viele Ergänzungsübungen in die Restzeit passen (Planungsregel der App, mindestens 1 ohne Video). */
export function exercisesFor(minutes: number, videoMinutes: number): number {
  const rest = Math.max(0, minutes - videoMinutes);
  const n = Math.floor(rest / MIN_PER_EXERCISE);
  return videoMinutes > 0 ? n : Math.max(1, n);
}

/** Heutiger DIY-Bereich aus der Wochenplanung (berücksichtigt Verein, Spiel, 48-h-Beinregel); sonst Oberkörper. */
export function recommendedKind(day: PlanDay | undefined): DiyKind {
  const s = day?.sessions.find((x) => !x.done && isDiyKind(x.kind));
  return s && isDiyKind(s.kind) ? s.kind : 'upper';
}

