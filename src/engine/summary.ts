import type { CheckIn, SetLog, TeamLoad, Workout } from '../db/types';

/** Jahresbilanz aus den lokalen Daten. */
export function yearSummary(year: number, d: { workouts: Workout[]; setLogs: SetLog[]; teamLoads: TeamLoad[]; checkins: CheckIn[] }) {
  const inYear = (iso?: string) => !!iso && new Date(iso).getFullYear() === year;
  const ws = d.workouts.filter((w) => w.finishedAt && inYear(w.finishedAt));
  const ids = new Set(ws.map((w) => w.id));
  const sets = d.setLogs.filter((l) => l.done && ids.has(l.workoutId));
  const minutes = ws.reduce((a, w) => a + (w.durationMin ?? Math.round((new Date(w.finishedAt!).getTime() - new Date(w.startedAt).getTime()) / 60000)), 0);
  const km = sets.reduce((a, l) => a + (l.meters ?? 0), 0) / 1000;
  const tonnage = sets.reduce((a, l) => a + (l.weightKg ?? 0) * (l.reps ?? 0), 0);
  const tl = d.teamLoads.filter((t) => t.date.startsWith(String(year)));
  const cis = d.checkins.filter((c) => c.date.startsWith(String(year))).map((c) => c.date).sort();
  let best = 0, cur = 0, prev: string | undefined;
  for (const day of cis) {
    const next = prev ? new Date(new Date(prev + 'T12:00').getTime() + 864e5).toISOString().slice(0, 10) : undefined;
    cur = prev && next === day ? cur + 1 : 1; best = Math.max(best, cur); prev = day;
  }
  return {
    workouts: ws.length, minutes, km: Math.round(km * 10) / 10, tonnage: Math.round(tonnage),
    trainings: tl.filter((t) => t.kind === 'club_training').length, matches: tl.filter((t) => t.kind === 'match').length,
    matchMinutes: tl.filter((t) => t.kind === 'match').reduce((a, t) => a + t.minutes, 0),
    checkins: cis.length, checkinStreak: best,
    sickDays: d.checkins.filter((c) => c.date.startsWith(String(year)) && (c.illness === 'fever' || c.illness === 'below')).length,
  };
}

/** Kurzbericht für Arzt oder Physio: letzte Wochen kompakt (nur Anzeige, bleibt auf dem Gerät). */
export function healthReport(now: Date, weeks: number, d: { workouts: Workout[]; teamLoads: TeamLoad[]; checkins: CheckIn[] }) {
  const from = new Date(now); from.setDate(now.getDate() - weeks * 7);
  const fromKey = from.toISOString().slice(0, 10);
  const cis = d.checkins.filter((c) => c.date >= fromKey).sort((a, b) => a.date.localeCompare(b.date));
  const ill = cis.filter((c) => c.illness !== 'none');
  const pain = cis.filter((c) => c.complaints.length > 0);
  const byWeek = Array.from({ length: weeks }, (_, i) => {
    const s = new Date(from); s.setDate(from.getDate() + i * 7);
    const e = new Date(s); e.setDate(s.getDate() + 7);
    const inW = (iso: string) => new Date(iso) >= s && new Date(iso) < e;
    const ws = d.workouts.filter((w) => w.finishedAt && inW(w.finishedAt));
    const tl = d.teamLoads.filter((t) => inW(t.date + 'T12:00'));
    return { start: s, extra: ws.length, extraMin: ws.reduce((a, w) => a + (w.durationMin ?? Math.round((new Date(w.finishedAt!).getTime() - new Date(w.startedAt).getTime()) / 60000)), 0), team: tl.length, teamMin: tl.reduce((a, t) => a + t.minutes, 0) };
  });
  return { from, ill, pain, byWeek, checkins: cis.length };
}
