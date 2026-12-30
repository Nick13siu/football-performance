import { useClock } from './useClock';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { daysSinceBackup } from '../db/backup';
import { loadEntries, loadTrend } from '../engine/load';
import { deloadAdvice, DELOAD_TEXT } from '../engine/deload';
import { isVacationActive, loadVacation } from './useVacation';
import { CompactPicks } from './PlaylistPicks';

/** Hinweise im Cockpit: Urlaub, Backup, Belastungssprung, Entlastungswoche. */
export default function CockpitNotices() {
  const clock = useClock();
  const d = useLiveQuery(async () => {
    const [vac, backup, loads, workouts, checkins, nCheck] = await Promise.all([loadVacation(), daysSinceBackup(), db.teamLoads.toArray(), db.workouts.toArray(), db.checkins.orderBy('date').reverse().limit(5).toArray(), db.checkins.count()]);
    const lastW = workouts.filter((w) => w.finishedAt).sort((a, b) => b.finishedAt!.localeCompare(a.finishedAt!))[0];
    const sets = lastW?.id != null ? await db.setLogs.where('workoutId').equals(lastW.id).toArray() : [];
    return { vac, backup, trend: loadTrend(loadEntries(loads, workouts)), deload: deloadAdvice(checkins, sets), hasData: nCheck + workouts.length + loads.length > 0 };
  }, [clock]);
  if (!d) return null;
  const pct = d.trend.change != null ? Math.round(d.trend.change * 100) : 0;
  return (
    <>
      {isVacationActive(d.vac) && <div className="notice small" style={{ marginBottom: 12 }}><b>Urlaubsmodus bis {new Date(d.vac!.to + 'T12:00').toLocaleDateString('de-DE')}</b> · nur Urlaubs-Equipment. <Link to="/settings" style={{ textDecoration: 'underline' }}>Ändern</Link></div>}
      {isVacationActive(d.vac) && <CompactPicks use="vacation" title="Ohne Geräte im Urlaub" />}
      {d.trend.spike && <div className="notice small" style={{ marginBottom: 12 }}><b>Belastung +{pct} % ➔ Extras diese Woche locker.</b> <details><summary>Warum?</summary>Gegenüber dem Schnitt der Vorwochen. Ein festes Verhältnis als Verletzungsampel ist wissenschaftlich umstritten, deshalb nur ein Hinweis. <Link to="/training/history" style={{ textDecoration: 'underline' }}>Verlauf</Link></details></div>}
      {d.deload.needed && <div className="notice small" style={{ marginBottom: 12 }}><b>Entlastungswoche empfohlen.</b> <details><summary>Warum?</summary>{d.deload.reasons.join(' ')} {DELOAD_TEXT}</details></div>}
      {d.hasData && (d.backup == null || d.backup >= 30) && <div className="notice small" style={{ marginBottom: 12 }}><b>Backup</b>: {d.backup == null ? 'noch keins' : `vor ${d.backup} Tagen`}. <Link to="/settings" style={{ textDecoration: 'underline' }}>Jetzt sichern</Link></div>}
    </>
  );
}
