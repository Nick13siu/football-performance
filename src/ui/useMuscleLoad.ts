import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { collectHits, muscleStates, type VideoTags } from '../engine/muscleLoad';
import { loadEvents } from './loadEvents';
import { PICKS } from './PlaylistPicks';
import { loadReadiness } from './readinessData';
import { loadVacation, skiWorkouts } from './useVacation';

const VIDEO_TAGS: VideoTags[] = PICKS.map((p) => ({ n: p.n, kind: p.kind, hard: p.hard, use: p.use }));

/** Uhr, die alle 5 Minuten weiterläuft (Ampel kühlt stündlich ab). */
function useNow(ms = 5 * 60000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

/** Ampel je Muskelgruppe aus allen Daten auf dem Gerät (nur lokal). */
export function useMuscleStates() {
  const now = useNow();
  const data = useLiveQuery(async () => {
    const t = new Date();
    const since = new Date(t.getTime() - 5 * 864e5).toISOString();
    const [events, overrides, workouts, plans, exercises, teamLoads, rd, vac] = await Promise.all([
      loadEvents(), db.eventOverrides.toArray(), db.workouts.where('startedAt').above(since).toArray(), db.plans.toArray(), db.exercises.toArray(), db.teamLoads.toArray(), loadReadiness(t), loadVacation(),
    ]);
    const ids = workouts.map((w) => w.id!).filter((x) => x != null);
    const setLogs = ids.length ? await db.setLogs.where('workoutId').anyOf(ids).toArray() : [];
    const ov = new Map(overrides.filter((o) => o.typeOverride).map((o) => [o.eventId, o.typeOverride!]));
    return { events: events.map((e) => (e.id != null && ov.has(e.id) ? { ...e, type: ov.get(e.id)! } : e)), workouts, plans, exercises, teamLoads, checkin: rd.today, vac, setLogs };
  }, [now.getHours()]);
  if (!data) return undefined;
  const hits = collectHits({ ...data, workouts: [...data.workouts, ...skiWorkouts(data.vac, now)], videos: VIDEO_TAGS, now });
  return muscleStates(hits, now, data.checkin);
}
