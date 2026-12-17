import type { Exercise, Plan } from '../db/types';

/**
 * Frühere Beschwerden/Verletzungen als einfache Merker. Die Auswahl wird nur lokal auf dem Gerät
 * gespeichert (IndexedDB, Schlüssel 'history'). Die App stellt keine Diagnosen; Hinweise sind
 * Vorsichtsregeln und verweisen bei Beschwerden auf Ärztin/Arzt oder Physiotherapie.
 */
export type HistoryFlag = 'knee' | 'back' | 'ankle' | 'hamstring';

export const HISTORY_OPTIONS: { id: HistoryFlag; label: string }[] = [
  { id: 'knee', label: 'Knieprobleme' },
  { id: 'back', label: 'Rückenschmerzen' },
  { id: 'ankle', label: 'Umknicken / Sprunggelenk' },
  { id: 'hamstring', label: 'Muskelverletzung hinterer Oberschenkel' },
];

export interface HistoryNote { flag: HistoryFlag; text: string; sources: string[]; planId?: string }

const SPRINT = new Set(['sprint_10', 'rsa_sprints', 'strides', 'flying_sprint', 'int_15_15', 'cod_505', 'half_kneeling_start', 'lunge_start', 'bounds', 'high_knee_run', 'b_skip', 'straight_leg_bound', 'sprinter_jump', 'jumps_to_sprint', 'cone_sprint_backpedal']);
const HAM_LOAD = new Set(['nordic', 'sl_rdl', 'db_rdl', 'roll_hamstrings']);
const DEEP_KNEE = new Set(['bss', 'goblet_squat', 'reverse_lunge', 'step_down', 'step_up', 'drop_jump', 'nordic', 'squat_jump', 'tuck_jump', 'split_jump', 'sprinter_jump']);
const SPINE = new Set(['db_rdl', 'sl_rdl', 'push_press', 'goblet_squat', 'farmer_carry', 'tuck_jump', 'roll_upper_back']);
const ANKLE_RISK = new Set(['cod_505', 'lateral_bound', 'sl_hops', 'line_hops', 'pogo', 'drop_jump', 'bounds', 'rebounder_react', 'skater_hop', 'straight_leg_bound', 'cone_sprint_backpedal']);

const KNEE = 'Nur im schmerzfreien Bereich trainieren. Bei Knieschmerzen Tiefe, Höhe oder Gewicht reduzieren und die Übung bei anhaltenden Beschwerden ärztlich oder physiotherapeutisch abklären lassen.';

export function exerciseNotes(ex: Exercise, flags: HistoryFlag[]): HistoryNote[] {
  const has = (f: HistoryFlag) => flags.includes(f);
  const out: HistoryNote[] = [];
  if (has('ankle') && (ex.impact === 'high' || ANKLE_RISK.has(ex.id) || SPRINT.has(ex.id)))
    out.push({ flag: 'ankle', planId: 'ankle_stability', sources: ['hupperets2009ankle'], text: 'Früheres Umknicken: Landungen sauber über dem Fuß, bei Unsicherheit weniger Kontakte. Das Sprunggelenk-Programm (Gleichgewicht, 3× pro Woche) hat in einer Studie erneutes Umknicken verringert (22 % statt 33 %). Eine Bandage kannst du tragen, sie ersetzt das Training aber nicht.' });
  if (has('hamstring') && (SPRINT.has(ex.id) || HAM_LOAD.has(ex.id) || ex.zone === 'MAX' || ex.zone === 'R'))
    out.push({ flag: 'hamstring', planId: undefined, sources: ['green2020hamstring', 'vanderhorst2015nordic'], text: 'Frühere Verletzung am hinteren Oberschenkel ist ein Risikofaktor für eine erneute (in einer Meta-Analyse etwa 2,7-faches Risiko). Gründlich aufwärmen, Tempo über mehrere Läufe steigern, nicht ermüdet maximal sprinten und Nordic Curls regelmäßig einbauen.' });
  if (has('knee') && (ex.legLoad === 'high' || DEEP_KNEE.has(ex.id) || (ex.impact === 'high' && ex.legLoad !== 'none')))
    out.push({ flag: 'knee', sources: ['heuristic'], text: KNEE });
  if (has('back') && (SPINE.has(ex.id) || (ex.impact === 'high' && ['pogo', 'line_hops', 'tuck_jump', 'drop_jump'].includes(ex.id))))
    out.push({ flag: 'back', sources: ['heuristic'], text: 'Früher Rückenschmerzen: Rumpf fest, neutraler Rücken, Sprungserien kurz halten und auf weiche Landungen achten. Bei Rückenschmerzen Umfang reduzieren und abklären lassen.' });
  return out;
}

export function planNotes(plan: Plan, exercises: Exercise[], flags: HistoryFlag[]): HistoryNote[] {
  const ids = new Set(plan.sessions.flatMap((s) => s.items.map((i) => i.exerciseId)));
  const seen = new Map<HistoryFlag, HistoryNote>();
  for (const ex of exercises) if (ids.has(ex.id)) for (const n of exerciseNotes(ex, flags)) if (!seen.has(n.flag)) seen.set(n.flag, n);
  return [...seen.values()].filter((n) => !(n.planId && n.planId === plan.id));
}
