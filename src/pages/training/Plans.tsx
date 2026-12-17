import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { evaluate } from '../../engine/rules';
import { useLoadContext } from '../../ui/useTraining';
import { VerdictPill, LOAD_LABEL } from '../../ui/bits';
import TrainingTabs from './TrainingTabs';

export default function Plans() {
  const plans = useLiveQuery(() => db.plans.toArray());
  const lc = useLoadContext();
  if (!plans || !lc) return null;
  return (
    <>
      <TrainingTabs />
      {plans.map((p) => {
        const best = p.sessions.map((s) => evaluate(p, s, lc.ctx).verdict).sort((a, b) => ['ok', 'caution', 'avoid'].indexOf(a) - ['ok', 'caution', 'avoid'].indexOf(b))[0];
        return (
          <Link key={p.id} to={`/training/plan/${p.id}`} className="card" style={{ display: 'block' }}>
            <div className="row" style={{ justifyContent: 'space-between' }}><b>{p.name}</b><VerdictPill v={best} /></div>
            <p className="small muted" style={{ margin: '6px 0' }}>{p.goal}</p>
            <div className="small muted">{p.sessions.length > 1 ? `${p.sessions.length} Einheiten · ` : ''}ca. {p.durationMin} Min · Intensität {p.intensity} · Beine {LOAD_LABEL[p.legLoad]}</div>
          </Link>
        );
      })}
    </>
  );
}
