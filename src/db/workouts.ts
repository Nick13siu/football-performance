import { db } from './db';
import type { Exercise, Plan, PlanItem, SetLog, Workout } from './types';

export async function startWorkout(opts: { plan?: Plan; sessionKey?: string; exercise?: Exercise; title?: string; planId?: string; sets?: number; reps?: string; target?: string; items?: PlanItem[]; videos?: number[] }): Promise<number> {
  const { plan, sessionKey, exercise } = opts;
  const session = plan?.sessions.find((s) => s.key === sessionKey) ?? plan?.sessions[0];
  const items: PlanItem[] = opts.items ?? session?.items ?? (exercise ? [{ exerciseId: exercise.id, sets: opts.sets ?? (exercise.unit === 'run' ? 1 : 3), reps: opts.reps ?? Object.values(exercise.methods)[0]?.reps ?? '', rest: Object.values(exercise.methods)[0]?.rest ?? '' }] : []);
  const exList = await db.exercises.bulkGet(items.map((i) => i.exerciseId));
  const legOrder = { none: 0, low: 1, medium: 2, high: 3 } as const;
  const legLoad = plan ? (session?.legLoad ?? plan.legLoad) : exList.reduce<Workout['legLoad']>((m, e) => (e && legOrder[e.legLoad] > legOrder[m] ? e.legLoad : m), 'none');
  const impact = plan ? (session?.legLoad === 'none' ? 'none' : plan.impact) : exList.some((e) => e?.impact === 'high') ? 'high' : 'none';
  const title = opts.title ?? (plan ? (plan.sessions.length > 1 ? `${plan.name}: ${session!.name}` : plan.name) : exercise!.name);
  return db.transaction('rw', db.workouts, db.setLogs, async () => {
    const workoutId = await db.workouts.add({ planId: plan?.id ?? opts.planId, sessionKey: session?.key ?? sessionKey, title, target: opts.target, items: opts.items, videos: opts.videos?.length ? opts.videos : undefined, startedAt: new Date().toISOString(), legLoad, impact });
    const logs: SetLog[] = [];
    items.forEach((it) => { for (let s = 0; s < it.sets; s++) logs.push({ workoutId, exerciseId: it.exerciseId, setIndex: s, done: false }); });
    await db.setLogs.bulkAdd(logs);
    return workoutId;
  });
}

export async function finishWorkout(id: number, rpe: number | undefined, notes: string) {
  const w = await db.workouts.get(id);
  if (!w) return;
  const finishedAt = new Date();
  await db.workouts.update(id, { finishedAt: finishedAt.toISOString(), rpe, notes: notes || undefined, durationMin: Math.max(1, Math.round((finishedAt.getTime() - new Date(w.startedAt).getTime()) / 60000)) });
}

export async function deleteWorkout(id: number) {
  await db.transaction('rw', db.workouts, db.setLogs, async () => {
    await db.setLogs.where('workoutId').equals(id).delete();
    await db.workouts.delete(id);
  });
}

export interface ExerciseStats {
  sessions: { workoutId: number; date: string; sets: SetLog[] }[];
  bestWeight?: number;
  bestReps?: number;
  bestRepsAtBestWeight?: number;
  bestSeconds?: number;
}

/** Bestleistungen nur aus tatsächlich abgehakten Sätzen. */
export async function exerciseStats(exerciseId: string): Promise<ExerciseStats> {
  const logs = (await db.setLogs.where('exerciseId').equals(exerciseId).toArray()).filter((l) => l.done);
  const workouts = new Map((await db.workouts.bulkGet([...new Set(logs.map((l) => l.workoutId))])).filter(Boolean).map((w) => [w!.id!, w!]));
  const byW = new Map<number, SetLog[]>();
  logs.forEach((l) => { if (workouts.has(l.workoutId)) byW.set(l.workoutId, [...(byW.get(l.workoutId) ?? []), l]); });
  const sessions = [...byW.entries()].map(([workoutId, sets]) => ({ workoutId, date: workouts.get(workoutId)!.startedAt, sets: sets.sort((a, b) => a.setIndex - b.setIndex) })).sort((a, b) => b.date.localeCompare(a.date));
  const max = (xs: (number | undefined)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? Math.max(...v) : undefined; };
  const bestWeight = max(logs.map((l) => l.weightKg));
  return {
    sessions, bestWeight,
    bestReps: max(logs.map((l) => l.reps)),
    bestRepsAtBestWeight: bestWeight != null ? max(logs.filter((l) => l.weightKg === bestWeight).map((l) => l.reps)) : undefined,
    bestSeconds: max(logs.map((l) => l.seconds)),
  };
}

/** Nachträglich eingetragene Einheit, z. B. FPRO-Technik, Lauf oder Peloton. */
export async function logManual(opts: { exercise: Exercise; date: string; minutes: number; km?: number; rpe?: number; notes?: string; planId?: string; sessionKey?: string; title?: string }) {
  const start = new Date(opts.date);
  const end = new Date(start.getTime() + opts.minutes * 60000);
  return db.transaction('rw', db.workouts, db.setLogs, async () => {
    const workoutId = await db.workouts.add({
      title: opts.title ?? opts.exercise.name, planId: opts.planId, sessionKey: opts.sessionKey,
      startedAt: start.toISOString(), finishedAt: end.toISOString(), durationMin: opts.minutes, rpe: opts.rpe, notes: opts.notes,
      legLoad: opts.exercise.legLoad, impact: opts.exercise.impact,
    });
    await db.setLogs.add({ workoutId, exerciseId: opts.exercise.id, setIndex: 0, seconds: opts.minutes * 60, meters: opts.km != null ? Math.round(opts.km * 1000) : undefined, done: true });
    return workoutId;
  });
}
