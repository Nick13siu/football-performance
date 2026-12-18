import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import TrainingTabs from './TrainingTabs';
import { EvidenceBadge } from '../../ui/bits';
import PaceCard from './PaceCard';
import PlaylistPicks from '../../ui/PlaylistPicks';

export default function Running() {
  const runPlans = useLiveQuery(() => db.runPlans.toArray());
  const football = useLiveQuery(() => db.plans.get('run_football'));
  const runs = useLiveQuery(async () => (await db.exercises.toArray()).filter((e) => e.unit === 'run' && e.id !== 'fpro_technique'));
  if (!runPlans || !runs) return null;
  return (
    <>
      <TrainingTabs />
      <PaceCard />
      {runPlans.map((p) => (
        <Link key={p.id} to={`/training/run/${p.id}`} className="card" style={{ display: 'block' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><b>{p.name}</b><EvidenceBadge e={p.evidence} /></div>
          <p className="small muted" style={{ margin: '6px 0 0' }}>{p.weeks.length} Wochen · 3 Läufe pro Woche · langer Lauf bis {Math.max(...p.weeks.flatMap((w) => w.runs.filter((r) => r.exerciseId === 'long_run' && r.label !== 'Halbmarathon').map((r) => parseFloat(r.amount))))} km</p>
        </Link>
      ))}
      {football && (
        <Link to="/training/plan/run_football" className="card" style={{ display: 'block' }}>
          <b>{football.name}</b>
          <p className="small muted" style={{ margin: '6px 0 0' }}>{football.sessions.map((s) => s.name).join(' · ')}</p>
        </Link>
      )}
      <Link to="/training/log" className="btn primary block" style={{ marginBottom: 12 }}>Lauf, FPRO oder Peloton nachtragen</Link>
      <div className="card">
        <h2>Laufformen</h2>
        <ul className="list">{runs.map((e) => (
          <li key={e.id}><Link to={`/training/exercise/${e.id}`} style={{ flex: 1 }}><b className="small">{e.name}</b><div className="small muted">{e.methods.r?.intensity}</div></Link><span className="muted">›</span></li>
        ))}</ul>
      </div>
      <PlaylistPicks use="running" title="Zum Mitlaufen aus deiner Playlist" />
    </>
  );
}
