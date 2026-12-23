import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Plan } from '../../db/types';
import { evaluate } from '../../engine/rules';
import { useLoadContext } from '../../ui/useTraining';
import { VerdictPill, LOAD_LABEL } from '../../ui/bits';
import TrainingTabs from './TrainingTabs';

/** Kernpläne für die Saison (Vereinstraining + Spiel). */
export const CORE_PLANS = ['lower_explosive', 'decel_accel', 'upper_physis', 'core_rotation', 'knee_thigh', 'peloton_football'];

type Filter = { id: string; label: string; test: (p: Plan) => boolean };
const FILTERS: Filter[] = [
  { id: 'all', label: 'Alle', test: () => true },
  { id: 'kraft', label: 'Kraft', test: (p) => p.category === 'kraft' },
  { id: 'speed', label: 'Speed', test: (p) => p.category === 'speed' },
  { id: 'schutz', label: 'Schutz', test: (p) => p.category === 'schutz' },
  { id: 'ausdauer', label: 'Ausdauer', test: (p) => p.category === 'ausdauer' },
  { id: 'short', label: '≤15 Min', test: (p) => p.durationMin <= 15 },
];

export default function Plans() {
  const plans = useLiveQuery(async () => (await db.plans.toArray()).filter((p) => !p.hidden));
  const lc = useLoadContext();
  const [f, setF] = useState('all');
  if (!plans || !lc) return null;
  const filter = FILTERS.find((x) => x.id === f)!;
  const card = (p: Plan) => {
    const best = p.sessions.map((s) => evaluate(p, s, lc.ctx).verdict).sort((a, b) => ['ok', 'caution', 'avoid'].indexOf(a) - ['ok', 'caution', 'avoid'].indexOf(b))[0];
    return (
      <Link key={p.id} to={`/training/plan/${p.id}`} className="card" style={{ display: 'block', padding: '12px 16px' }}>
        <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}><b>{p.name}</b><VerdictPill v={best} /></div>
        <div className="small muted" style={{ marginTop: 4 }}>{p.durationMin} Min · Beine {LOAD_LABEL[p.legLoad]}{p.sessions.length > 1 ? ` · ${p.sessions.length} Einheiten` : ''}</div>
      </Link>
    );
  };
  const byName = (a: Plan, b: Plan) => a.name.localeCompare(b.name, 'de');
  const core = CORE_PLANS.map((id) => plans.find((p) => p.id === id)).filter((p): p is Plan => !!p);
  const rest = plans.filter((p) => !CORE_PLANS.includes(p.id) && !p.group).sort(byName);
  const fold = (title: string, list: Plan[]) => (
    <details className="card" style={{ padding: '12px 16px' }}>
      <summary><b>{title}</b> <span className="small muted">{list.length}</span></summary>
      {list.map(card)}
    </details>
  );
  return (
    <>
      <TrainingTabs />
      <div className="chips" style={{ marginBottom: 8 }}>{FILTERS.map((x) => <button key={x.id} className={`chip ${f === x.id ? 'on' : ''}`} onClick={() => setF(x.id)}>{x.label}</button>)}</div>
      {f === 'all' ? (<>
        <h3 className="small muted" style={{ margin: '4px 4px 8px' }}>DEINE KERNPLÄNE</h3>
        {core.map(card)}
        <h3 className="small muted" style={{ margin: '16px 4px 8px' }}>ALLE WEITEREN</h3>
        {rest.map(card)}
        {fold('Ohne Verein (Pause, Sommer)', plans.filter((p) => p.group === 'offseason').sort(byName))}
        {fold('Mehr', plans.filter((p) => p.group === 'more').sort(byName))}
      </>) : plans.filter(filter.test).sort((a, b) => Number(!!a.group) - Number(!!b.group) || byName(a, b)).map(card)}
    </>
  );
}
