import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

export interface Vacation { from: string; to: string; equipment: string[]; /** Skiurlaub: jeder Urlaubstag zählt als starke Beinbelastung. */ ski?: boolean }
/** Equipment, das im Urlaub zur Wahl steht. Körpergewicht ist immer dabei. */
export const VACATION_EQUIPMENT: { id: string; label: string }[] = [
  { id: 'band', label: 'Terra-Band' }, { id: 'mat', label: 'Matte' }, { id: 'dumbbells', label: 'Kurzhanteln' },
  { id: 'pullup_bar', label: 'Klimmzugstange' }, { id: 'blackroll', label: 'Blackroll' }, { id: 'pitch', label: 'Platz/Wiese' },
  { id: 'backpack', label: 'Rucksack' }, { id: 'ab_roller', label: 'Ab-Roller' },
];

const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export async function loadVacation(): Promise<Vacation | null> {
  return ((await db.settings.get('vacation'))?.value as Vacation | undefined) ?? null;
}
/** Urlaubs-Material: Band ist immer dabei, Tisch und Handtuch gibt es überall (Nick, 25.12.). */
export const vacationGear = (v: Pick<Vacation, 'equipment'>) => new Set(['bodyweight', 'band', 'table', 'towel', ...v.equipment]);
export const isVacationActive = (v: Vacation | null | undefined, day = todayKey()) => !!v && v.from <= day && day <= v.to;
export function useVacation() { return useLiveQuery(loadVacation); }
export async function saveVacation(v: Vacation | null) {
  if (v) await db.settings.put({ key: 'vacation', value: v }); else await db.settings.delete('vacation');
}

import type { Exercise, Plan, Workout } from '../db/types';

const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/**
 * Skitage als Einheiten mit starker Beinbelastung (Planungsregel der App): vergangene Urlaubstage der letzten 3 Tage,
 * damit die 48-h-Regel greift. Der heutige Tag zählt ab 16 Uhr.
 */
export function skiWorkouts(v: Vacation | null | undefined, now = new Date()): Workout[] {
  if (!v?.ski) return [];
  const out: Workout[] = [];
  for (let i = 0; i <= 3; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const k = keyOf(d);
    if (k < v.from || k > v.to) continue;
    const end = new Date(d); end.setHours(16, 0, 0, 0);
    if (end > now) continue;
    const start = new Date(d); start.setHours(10, 0, 0, 0);
    out.push({ title: 'Skifahren', startedAt: start.toISOString(), finishedAt: end.toISOString(), legLoad: 'high', impact: 'low' });
  }
  return out;
}
/** Prüft, ob alle Übungen eines Plans mit dem Urlaubs-Equipment gehen. */
export function vacationPlanOk(v: Vacation, plans: Plan[], exercises: Exercise[]) {
  const have = vacationGear(v);
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  /** sessionKey fehlt: geht irgendeine Einheit (Versionen) bzw. alle Einheiten (normale Pläne)? */
  return (planId: string, sessionKey?: string) => {
    const p = plans.find((x) => x.id === planId);
    if (!p) return false;
    // Im Skiurlaub sind die Beine täglich belastet: keine zusätzlichen Bein- oder Sprungeinheiten.
    if (v.ski && (p.legLoad === 'high' || p.legLoad === 'medium' || p.impact === 'high')) return false;
    const ok = (s: Plan['sessions'][number]) => s.items.every((i) => (exMap.get(i.exerciseId)?.equipment ?? []).every((q) => have.has(q)));
    if (sessionKey) { const s = p.sessions.find((x) => x.key === sessionKey); return !!s && ok(s); }
    return p.versions ? p.sessions.some(ok) : p.sessions.every(ok);
  };
}
