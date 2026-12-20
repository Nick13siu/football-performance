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
export const CORE_PLANS = ['speed_pre_training', 'upper_emom', 'core_rotation', 'fifa11_part2', 'lower_explosive', 'peloton_football'];
/** Klassische Gym-Splits: eher für Pause und Sommer, ohne Vereinstraining. */
export const OFFSEASON_PLANS = ['fullbody', 'upper_lower', 'ppl', 'hypertrophy_split', 'explosive_split'];
const GYM_EXPLOSIVE = ['lower_explosive', 'explosive_split', 'football_athletic'];

type Filter = { id: string; label: string; test: (p: Plan) => boolean };
const FILTERS: Filter[] = [
  { id: 'all', label: 'Alle', test: () => true },
  { id: 'speed', label: 'Speed', test: (p) => p.method === 'explosive' && !GYM_EXPLOSIVE.includes(p.id) },
  { id: 'strength', label: 'Kraft', test: (p) => p.method === 'hypertrophy' || GYM_EXPLOSIVE.includes(p.id) },
  { id: 'core', label: 'Rumpf', test: (p) => p.method === 'core' },
  { id: 'prevent', label: 'Schutz', test: (p) => p.method === 'prevention' },
  { id: 'endurance', label: 'Ausdauer', test: (p) => p.method === 'endurance' },
  { id: 'recovery', label: 'Erholung', test: (p) => p.method === 'recovery' },
  { id: 'short', label: '≤ 15 Min', test: (p) => p.durationMin <= 15 },
];

export default function Plans() {
  const plans = useLiveQuery(() => db.plans.toArray());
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
  const rest = plans.filter((p) => !CORE_PLANS.includes(p.id) && !OFFSEASON_PLANS.includes(p.id)).sort(byName);
  const off = plans.filter((p) => OFFSEASON_PLANS.includes(p.id)).sort(byName);
  return (
    <>
      <TrainingTabs />
      <div className="chips" style={{ marginBottom: 8 }}>{FILTERS.map((x) => <button key={x.id} className={`chip ${f === x.id ? 'on' : ''}`} onClick={() => setF(x.id)}>{x.label}</button>)}</div>
      {f === 'all' ? (<>
        <h3 className="small muted" style={{ margin: '4px 4px 8px' }}>DEINE KERNPLÄNE</h3>
        {core.map(card)}
        <h3 className="small muted" style={{ margin: '16px 4px 8px' }}>ALLE WEITEREN</h3>
        {rest.map(card)}
        <details className="card" style={{ padding: '12px 16px' }}>
          <summary><b>Ohne Verein (Pause, Sommer)</b> <span className="small muted">{off.length}</span></summary>
          <p className="small muted">Klassische Gym-Pläne. Neben 3× Vereinstraining und Spiel meist zu viel.</p>
          {off.map(card)}
        </details>
      </>) : plans.filter(filter.test).sort(byName).map(card)}
    </>
  );
}
