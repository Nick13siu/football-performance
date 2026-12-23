import type { Exercise, PlanItem } from '../db/types';
import type { WeekMode } from './phase';

/**
 * Baukasten „DIY“ (Nick, 23.12.): feste Bereiche, Übungen frei wählbar aus dem vorhandenen Pool.
 * Zuordnung der Übungen zu den Bereichen = Planungsregel der App.
 */
export type DiyKind = 'upper' | 'legs';
export interface DiySlot { id: string; name: string; optional?: boolean; ids: string[]; muscles: string[]; side?: 'push' | 'pull' }

export const DIY_SLOTS: Record<DiyKind, DiySlot[]> = {
  upper: [
    { id: 'chest', name: 'Brust / Druck horizontal', side: 'push', muscles: ['chest'], ids: ['pushup', 'weighted_pushup', 'deficit_pushup', 'feet_elevated_pushup', 'db_floor_press', 'band_chest_press', 'band_pushup', 'band_chest_fly', 'plyo_pushup'] },
    { id: 'back', name: 'Rücken / Zug', side: 'pull', muscles: ['back'], ids: ['pullup', 'chinup', 'weighted_pullup', 'negative_pullup', 'band_assisted_pullup', 'db_row', 'band_row', 'band_seated_row', 'band_single_arm_pulldown', 'band_lat_pull_hinged', 'band_straight_arm_pulldown'] },
    { id: 'shoulder', name: 'Schultern / Druck vertikal', side: 'push', muscles: ['shoulders'], ids: ['db_shoulder_press', 'pike_pushup', 'band_shoulder_press', 'db_lateral_raise', 'band_front_lateral_raise', 'push_press'] },
    { id: 'rear', name: 'Hintere Schulter / Haltung', side: 'pull', muscles: [], ids: ['band_face_pull', 'band_pull_apart', 'band_external_rotation', 'band_bent_over_raise', 'scapular_pullup', 'dead_hang'] },
    { id: 'arms', name: 'Arme (Bizeps / Trizeps)', optional: true, muscles: ['biceps', 'triceps'], ids: ['db_curl', 'band_curl', 'chinup', 'close_pushup', 'db_overhead_ext', 'band_triceps_pushdown', 'band_triceps_kickback', 'band_overhead_ext'] },
    { id: 'core', name: 'Rumpf / Anti-Rotation', muscles: ['core', 'abs'], ids: ['band_pallof_press', 'side_plank', 'dead_bug', 'ab_wheel', 'plank', 'band_reverse_woodchop', 'hollow_hold', 'hanging_knee_raise', 'farmer_carry'] },
  ],
  legs: [
    { id: 'single', name: 'Einbeinig / Quad', muscles: ['quads'], ids: ['bss', 'reverse_lunge', 'step_up', 'step_down', 'band_lunge', 'split_jump', 'skater_hop'] },
    { id: 'hinge', name: 'Hüfte / Beinbeuger', muscles: ['hamstrings', 'glutes'], ids: ['sl_rdl', 'db_rdl', 'nordic', 'band_hamstring_curl', 'sl_hip_thrust', 'band_pull_through'] },
    { id: 'groin', name: 'Leiste / Adduktoren', muscles: ['adductors'], ids: ['copenhagen', 'band_hip_adduction', 'band_lateral_walk'] },
    { id: 'calf', name: 'Wade / Soleus / Sprunggelenk', muscles: ['calves'], ids: ['soleus_raise', 'sl_calf_raise', 'tibialis_raise', 'ankle_balance', 'ankle_balance_ball', 'band_calf_press', 'pogo', 'line_hops'] },
    { id: 'knee', name: 'Knie-Isometrie', optional: true, muscles: [], ids: ['spanish_squat', 'wall_sit'] },
  ],
};

/** Material, das überall geht (wie in scalePlan). */
const SOFT = new Set(['bodyweight', 'mat', 'backpack', 'pitch']);
/** Schwere Sprünge: in der Saison nicht im Beine-DIY (Nick, 23.12.). */
export const isJump = (e: Pick<Exercise, 'impact'>) => e.impact === 'high';

/** Übungen eines Bereichs: Material am Ort (have, fehlt = alles), in der Saison bei Beinen ohne Sprünge. */
export function slotExercises(kind: DiyKind, slot: DiySlot, exercises: Exercise[], have: Set<string> | undefined, mode: WeekMode): Exercise[] {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  return slot.ids.map((id) => byId.get(id)).filter((e): e is Exercise => !!e)
    .filter((e) => !have || e.equipment.every((q) => SOFT.has(q) || have.has(q)))
    .filter((e) => !(kind === 'legs' && mode === 'season' && isJump(e)));
}

const PREF: Record<DiyKind, string[]> = { upper: ['h', 'c', 'p', 'i'], legs: ['h', 'p', 'c', 'e', 'i'] };
/** Satz-/Wdh.-Vorschlag aus der Übung (Dosierung der App). */
export function diyItem(kind: DiyKind, e: Exercise): PlanItem {
  const key = PREF[kind].find((k) => (e.methods as Record<string, unknown>)[k]) ?? Object.keys(e.methods)[0];
  const d = (e.methods as Record<string, { sets: string; reps: string; rest: string }>)[key];
  const sets = Number(String(d?.sets ?? '3').match(/\d+/)?.[0] ?? 3);
  const load = key === 'h' ? 'hyp' : key === 'c' ? 'ke' : key === 'i' ? 'ik' : key === 'e' ? 'plyo' : 'iso';
  return { exerciseId: e.id, sets: Math.max(2, Math.min(4, sets)), reps: d?.reps ?? '', rest: d?.rest ?? '', load };
}

/** Auswahl je Bereich: Übung oder Video aus der Playlist. */
export type DiyPick = { type: 'ex'; id: string } | { type: 'video'; n: number };
export type DiySelection = Record<string, DiyPick | undefined>;

/** Welche Bereiche ein Video abdeckt (über die Muskel-Zuordnung der Playlist). */
export function videoSlots(kind: DiyKind, use: string[]): string[] {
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
