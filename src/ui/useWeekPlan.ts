import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { EventType, Expected } from '../db/types';
import { planDays, type Kind, type Pins, type VideoPick } from '../engine/weekPlan';
import type { Budget, Phase } from '../engine/phase';
import { PICKS, pickTitle, pickMinutes } from './PlaylistPicks';
import { loadHomes } from './useHomes';
import { planGear } from '../engine/homes';
import { loadReadiness } from './readinessData';
import { isVacationActive, loadVacation, skiWorkouts } from './useVacation';
import { loadEvents } from './loadEvents';
import { loadPins } from './weekPins';
import type { TrainingPrefs } from './useTrainingPrefs';

export const VIDEOS: VideoPick[] = PICKS.map((p) => ({ n: p.n, title: pickTitle(p), kind: p.kind, min: pickMinutes(p), hard: p.hard, phases: p.phases, gear: p.gear }));
const ZONE2_EX = new Set(['easy_run', 'long_run', 'peloton_recovery', 'tempo_run', 'int_4x4', 'int_15_15', 'rsa_sprints', 'fartlek']);

/** Alle Daten, die der Wochenplaner braucht (Wochenansicht und Coach-Karte im Cockpit). */
export function useWeekPlanData() {
  return useLiveQuery(async () => {
    const now = new Date();
    const [events, overrides, workouts, plans, rd, teamLoads, vacation, exercises, pins, homes] = await Promise.all([loadEvents(), db.eventOverrides.toArray(), db.workouts.toArray(), db.plans.toArray(), loadReadiness(now), db.teamLoads.toArray(), loadVacation(), db.exercises.toArray(), loadPins(), loadHomes()]);
    const ov = new Map<number, EventType>();
    const expected = new Map<number, Expected>();
    overrides.forEach((o) => { if (o.typeOverride) ov.set(o.eventId, o.typeOverride); if (o.expected) expected.set(o.eventId, o.expected); });
    // Frei eingetragene Läufe/Peloton (ohne Plan) als Zone 2 zählen
    const since = new Date(now.getTime() - 14 * 864e5).toISOString();
    const free = workouts.filter((w) => !w.planId && w.id != null && w.startedAt >= since);
    const logs = free.length ? await db.setLogs.where('workoutId').anyOf(free.map((w) => w.id!)).toArray() : [];
    const workoutKinds = new Map<number, Kind>();
    logs.forEach((l) => { if (ZONE2_EX.has(l.exerciseId)) workoutKinds.set(l.workoutId, 'zone2'); else if (l.exerciseId === 'strides') workoutKinds.set(l.workoutId, 'speed'); });
    workouts.forEach((w) => { const v = w.planId?.startsWith('video:') ? VIDEOS.find((x) => `video:${x.n}` === w.planId) : undefined; if (v?.kind && w.id != null) workoutKinds.set(w.id, v.kind); });
    return { events, ov, expected, workouts, plans, readiness: rd.readiness, teamLoads, vacation, exercises, pins, workoutKinds, homes, gear: planGear(plans, exercises) };
  }, []);
}
export type WeekPlanData = NonNullable<ReturnType<typeof useWeekPlanData>>;

export function computeWeekPlan(data: WeekPlanData, prefs: TrainingPrefs, phase: Phase, budget: Budget, planOk: ((id: string) => boolean) | undefined, pins: Pins = data.pins) {
  const vacOn = isVacationActive(data.vacation);
  return planDays({
    events: data.events, overrides: data.ov, expected: data.expected, workouts: [...data.workouts, ...skiWorkouts(data.vacation)], plans: data.plans,
    prefs: { budget, dayMinutes: prefs.dayMinutes, capacity: prefs.capacity }, readinessToday: data.readiness, teamLoads: data.teamLoads,
    pins, workoutKinds: data.workoutKinds, planOk, horizon: 10,
    homes: vacOn ? null : data.homes, planGear: data.gear, videos: VIDEOS, phase,
  });
}
