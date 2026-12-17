import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

export interface Vacation { from: string; to: string; equipment: string[] }
/** Equipment, das im Urlaub zur Wahl steht. Körpergewicht ist immer dabei. */
export const VACATION_EQUIPMENT: { id: string; label: string }[] = [
  { id: 'band', label: 'Bänder' }, { id: 'mat', label: 'Matte' }, { id: 'dumbbells', label: 'Kurzhanteln' },
  { id: 'pullup_bar', label: 'Klimmzugstange' }, { id: 'blackroll', label: 'Blackroll' }, { id: 'pitch', label: 'Platz/Wiese' },
];

const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export async function loadVacation(): Promise<Vacation | null> {
  return ((await db.settings.get('vacation'))?.value as Vacation | undefined) ?? null;
}
export const isVacationActive = (v: Vacation | null | undefined, day = todayKey()) => !!v && v.from <= day && day <= v.to;
export function useVacation() { return useLiveQuery(loadVacation); }
export async function saveVacation(v: Vacation | null) {
  if (v) await db.settings.put({ key: 'vacation', value: v }); else await db.settings.delete('vacation');
}

import type { Exercise, Plan } from '../db/types';
/** Prüft, ob alle Übungen eines Plans mit dem Urlaubs-Equipment gehen. */
export function vacationPlanOk(v: Vacation, plans: Plan[], exercises: Exercise[]) {
  const have = new Set(['bodyweight', ...v.equipment]);
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  return (planId: string) => {
    const p = plans.find((x) => x.id === planId);
    if (!p) return false;
    return p.sessions.every((s) => s.items.every((i) => (exMap.get(i.exerciseId)?.equipment ?? []).every((q) => have.has(q))));
  };
}
