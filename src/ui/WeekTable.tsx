import { Link } from 'react-router-dom';
import { dayKey, isRestDay, planGoal, type Kind, type PlanDay } from '../engine/weekPlan';
import { effectiveType } from '../engine/dayContext';
import { useComputedWeek } from './useWeekPlan';

/** Farbe und Bild je Art (Nick, 24.12.: Tabelle farblich ansprechend). */
export const KIND_STYLE: Record<Kind, { icon: string; color: string }> = {
  upper: { icon: '💪', color: '#8b5cf6' }, speed: { icon: '🔥', color: '#f97316' }, legs: { icon: '🦵', color: '#22c55e' },
  zone2: { icon: '🏃', color: '#06b6d4' }, core: { icon: '🧱', color: '#a855f7' }, prehab: { icon: '🛡️', color: '#eab308' }, mobility: { icon: '🧘', color: '#38bdf8' },
};
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const hm = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

/** Cockpit: Termine und geplante Trainings der laufenden Woche (Mo–So), heute farbig markiert. */
export default function WeekTable() {
  const cw = useComputedWeek();
  if (!cw) return null;
  const { data, days, weeks } = cw;
  const now = new Date();
  const today = dayKey(now);
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
  const g = planGoal(weeks[0]);
  const rows = week.map((date) => {
    const key = dayKey(date);
    const pd: PlanDay | undefined = days.find((d) => d.key === key);
    const all = data.events.filter((e) => dayKey(new Date(e.start)) === key).sort((a, b) => a.start.localeCompare(b.start));
    const evs = all.filter((e) => !e.cancelled);
    const match = evs.find((e) => effectiveType(e, data.ov) === 'match');
    const club = evs.find((e) => effectiveType(e, data.ov) === 'club_training');
    // Weitere SpielerPlus-Termine (Nick, 24.12.) und abgesagte Team-Termine durchgestrichen.
    const other = evs.filter((e) => !['match', 'club_training'].includes(effectiveType(e, data.ov)));
    const off = all.filter((e) => e.cancelled && e.skipReason === 'von dir abgesagt' && ['match', 'club_training'].includes(effectiveType(e, data.ov)));
    // Vergangene Tage: erledigte Einheiten; heute und später: Plan.
    const done = data.workouts.filter((w) => w.finishedAt && dayKey(new Date(w.finishedAt)) === key && w.planId);
    return { date, key, pd, match, club, other, off, done, past: key < today };
  });
  return (
    <div className="card wt">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
        <Link to="/training/week" style={{ color: 'inherit', textDecoration: 'none' }}><h2 style={{ margin: 0 }}>Diese Woche ›</h2></Link>
        <span className="row" style={{ gap: 6 }}><Link to="/calendar" className="pill" aria-label="Termine anpassen">✏️ Termine</Link><span className="pill accent">{g.done}/{g.target}</span></span>
      </div>
      <Link to="/training/week" aria-label="Zur Wochenansicht" style={{ color: 'inherit', textDecoration: 'none', display: 'block' }}>
      <table className="wt-table">
        <tbody>{rows.map((r) => {
          const sessions = r.past ? [] : r.pd?.sessions ?? [];
          const rest = !r.past && r.pd && isRestDay(r.pd) && !r.pd.fixed;
          return (
            <tr key={r.key} className={r.key === today ? 'today' : r.past ? 'past' : undefined}>
              <th scope="row"><b>{WD[r.date.getDay()]}</b><span>{r.date.getDate()}.</span></th>
              <td>
                {r.match && <span className="wt-chip match">⚽ Spiel {hm(r.match.start)}</span>}
                {r.club && <span className="wt-chip club">👥 Training {hm(r.club.start)}</span>}
                {r.off.map((e) => <span key={e.id} className="wt-chip off">{effectiveType(e, data.ov) === 'match' ? '⚽' : '👥'} fällt aus</span>)}
                {r.other.map((e) => <span key={e.id} className="wt-chip other">📅 {e.title} {hm(e.start)}</span>)}
                {r.pd?.fixed && !r.match && <span className="wt-chip fixed">🧘 {r.pd.fixed.title}</span>}
                {sessions.map((s) => <span key={s.planId + s.title} className={`wt-chip${s.done ? ' done' : ''}`} style={{ '--k': KIND_STYLE[s.kind].color } as React.CSSProperties}>{s.done ? '✓' : KIND_STYLE[s.kind].icon} {s.title}</span>)}
                {r.past && r.done.map((w) => <span key={w.id} className="wt-chip done">✓ {w.title}</span>)}
                {rest && !r.club && <span className="wt-chip rest">😴 Ruhetag</span>}
              </td>
            </tr>
          );
        })}</tbody>
      </table>
      </Link>
    </div>
  );
}
