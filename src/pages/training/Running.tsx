import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import TrainingTabs from './TrainingTabs';
import PaceCard from './PaceCard';
import PlaylistPicks from '../../ui/PlaylistPicks';

const RUN_COLORS = ['#06b6d4', '#22c55e', '#f97316', '#8b5cf6', '#eab308', '#ef4444'];

export default function Running() {
  const runPlans = useLiveQuery(() => db.runPlans.toArray());
  const football = useLiveQuery(() => db.plans.get('run_football'));
  const runs = useLiveQuery(async () => (await db.exercises.toArray()).filter((e) => e.unit === 'run' && e.id !== 'fpro_technique'));
  if (!runPlans || !runs) return null;
  return (
    <>
      <TrainingTabs />
      <PaceCard />
      {runPlans.map((p, i) => (
        <Link key={p.id} to={`/training/run/${p.id}`} className="card run-tile" style={{ display: 'block', '--k': ['#06b6d4', '#ef4444', '#8b5cf6', '#f97316'][i % 4] } as React.CSSProperties}>
          <div className="row" style={{ justifyContent: 'space-between' }}><b>🏁 {p.name}</b><span className="pill">{p.weeks.length} Wo.</span></div>
          <p className="small muted" style={{ margin: '6px 0 0' }}>{p.weeks.length} Wochen · 3 Läufe pro Woche · langer Lauf bis {Math.max(...p.weeks.flatMap((w) => w.runs.filter((r) => r.exerciseId === 'long_run' && r.label !== 'Halbmarathon').map((r) => parseFloat(r.amount))))} km</p>
        </Link>
      ))}
      {football && (
        <Link to="/training/plan/run_football" className="card run-tile" style={{ display: 'block', '--k': '#22c55e' } as React.CSSProperties}>
          <b>⚽ {football.name}</b>
          <p className="small muted" style={{ margin: '6px 0 0' }}>{football.sessions.map((s) => s.name).join(' · ')}</p>
        </Link>
      )}
      <Link to="/training/log" className="btn primary block" style={{ marginBottom: 12 }}>Lauf, FPRO oder Peloton nachtragen</Link>
      <div className="card">
        <h2>Laufformen</h2>
        <ul className="run-forms">{runs.map((e, i) => (
          <li key={e.id} style={{ '--k': RUN_COLORS[i % RUN_COLORS.length] } as React.CSSProperties}><Link to={`/training/exercise/${e.id}`}><span aria-hidden="true">🏃</span><b className="small">{e.name}</b><span className="small muted">{e.methods.r?.intensity}</span></Link></li>
        ))}</ul>
      </div>
      <PlaylistPicks use="running" title="Zum Mitlaufen aus deiner Playlist" />
    </>
  );
}
