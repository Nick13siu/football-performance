import { useState } from 'react';
import { DIY_KINDS, DIY_TITLE, type DiyKind } from '../../engine/diy';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Plan } from '../../db/types';
import type { WeekMode } from '../../engine/phase';
import { evaluate, type Verdict } from '../../engine/rules';
import { useLoadContext } from '../../ui/useTraining';
import { useWeekMode } from '../../ui/useWeekMode';
import { planLegLabel, planTimeLabel } from '../../ui/bits';
import TrainingTabs from './TrainingTabs';

/** Kernpläne je Modus (Nick, 23.12.). */
const CORE_PLANS: Record<WeekMode, string[]> = {
  season: ['upper_physis', 'core_rotation', 'pre_activation', 'legs_light', 'knee_thigh', 'peloton_football'],
  holiday: ['lower_explosive', 'legs_single', 'decel_accel', 'speed_stages', 'upper_physis', 'prep_stages'],
};
/** Sonderfälle: erscheinen situativ im Cockpit, sonst eingeklappt. */
const SPECIAL_PLANS = ['joker_md1', 'comeback_week', 'recovery', 'minimum10'];
/** Nicht in der Liste (eigener Reiter). */
const NOT_LISTED = ['mobility_flow'];
/** Intensive Pläne: in der Saison nur mit Abstand, eigentlich für Ferien und Pause. */
const isIntense = (p: Plan) => p.legLoad === 'high' || p.impact === 'high' || p.method === 'explosive';

type Filter = { id: string; label: string; test: (p: Plan) => boolean };
const FILTERS: Filter[] = [
  { id: 'all', label: 'Alle', test: () => true },
  { id: 'kraft', label: 'Kraft', test: (p) => p.category === 'kraft' },
  { id: 'speed', label: 'Speed', test: (p) => p.category === 'speed' },
  { id: 'schutz', label: 'Schutz', test: (p) => p.category === 'schutz' },
  { id: 'ausdauer', label: 'Cardio', test: (p) => p.category === 'ausdauer' },
];
const DIY_OF_FILTER: Record<string, DiyKind[]> = { all: DIY_KINDS, kraft: ['upper', 'legs', 'core'], speed: ['speed'], schutz: ['prehab'], ausdauer: ['zone2'] };
const RANK: Record<Verdict, number> = { ok: 0, caution: 1, avoid: 2 };

export default function Plans() {
  const plans = useLiveQuery(async () => (await db.plans.toArray()).filter((p) => !p.hidden && !p.diy && !NOT_LISTED.includes(p.id)));
  const lc = useLoadContext();
  const wm = useWeekMode();
  const [f, setF] = useState('all');
  if (!plans || !lc || !wm) return null;
  const filter = FILTERS.find((x) => x.id === f)!;
  const card = (p: Plan) => {
    const best = p.sessions.map((s) => evaluate(p, s, lc.ctx).verdict).sort((a, b) => RANK[a] - RANK[b])[0];
    const badge = best === 'avoid' ? { cls: 'danger', text: 'Heute nicht' }
      : wm.mode === 'season' && isIntense(p) ? { cls: 'warn', text: 'Ferien-Fokus' }
      : best === 'caution' ? { cls: 'warn', text: 'Eingeschränkt' } : undefined;
    return (
      <Link key={p.id} to={`/training/plan/${p.id}`} className="card" style={{ display: 'block', padding: '12px 16px' }}>
        <div className="row" style={{ justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
          <b>{p.name}</b>
          {badge ? <span className={`pill ${badge.cls}`}>{badge.text}</span> : <span className="okdot" title="Passt heute" aria-label="Passt heute" />}
        </div>
        <div className="small muted" style={{ marginTop: 4 }}>{planTimeLabel(p)} · Beine {planLegLabel(p)}{p.videoPicks?.length || p.videos?.length ? ' · ▶ Video' : ''}</div>
      </Link>
    );
  };
  const diyKinds = DIY_OF_FILTER[f] ?? [];
  const diyRow = diyKinds.length > 0 && (
    <>
      <h3 className="small muted" style={{ margin: '12px 4px 8px' }}>SELBST ZUSAMMENSTELLEN</h3>
      <div className="chips" style={{ margin: '0 0 12px', gap: 6, flexWrap: 'wrap', overflow: 'visible' }}>
        {diyKinds.map((k) => <Link key={k} to={`/training/diy/${k}`} className="chip">{DIY_TITLE[k]}</Link>)}
      </div>
    </>
  );
  const byName = (a: Plan, b: Plan) => a.name.localeCompare(b.name, 'de');
  const coreIds = CORE_PLANS[wm.mode];
  const core = coreIds.map((id) => plans.find((p) => p.id === id)).filter((p): p is Plan => !!p);
  const special = SPECIAL_PLANS.map((id) => plans.find((p) => p.id === id)).filter((p): p is Plan => !!p);
  const rest = plans.filter((p) => !coreIds.includes(p.id) && !SPECIAL_PLANS.includes(p.id)).sort(byName);
  const mobilityLink = <Link to="/mobility" className="card small" style={{ display: 'block', padding: '10px 16px' }}>Mobility → Reiter Mobility</Link>;
  const fold = (title: string, list: Plan[], extra?: React.ReactNode) => (
    <details className="card" style={{ padding: '12px 16px' }}>
      <summary><b>{title}</b> <span className="small muted">{list.length}</span></summary>
      {list.map(card)}
      {extra}
    </details>
  );
  return (
    <>
      <TrainingTabs />
      <div className="chips" style={{ marginBottom: 8, gap: 6 }}>{FILTERS.map((x) => <button key={x.id} className={`chip ${f === x.id ? 'on' : ''}`} onClick={() => setF(x.id)}>{x.label}</button>)}</div>
      {f === 'all' ? (<>
        <h3 className="small muted" style={{ margin: '4px 4px 8px' }}>{wm.mode === 'season' ? 'KERNPLÄNE SAISON' : 'KERNPLÄNE FERIEN'}</h3>
        {core.map(card)}
        {diyRow}
        {fold('Sonderfälle', special)}
        {fold('Weitere Pläne (Ferien / Archiv)', rest, mobilityLink)}
      </>) : (<>
        {diyRow}
        {plans.filter((p) => filter.test(p) && !SPECIAL_PLANS.includes(p.id)).sort((a, b) => Number(!coreIds.includes(a.id)) - Number(!coreIds.includes(b.id)) || byName(a, b)).map(card)}
        {f === 'schutz' && mobilityLink}
      </>)}
    </>
  );
}
