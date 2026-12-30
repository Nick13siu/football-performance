import { DIY_KINDS, DIY_TITLE, recommendedKind, type DiyKind } from '../../engine/diy';
import { useComputedWeek } from '../../ui/useWeekPlan';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Plan } from '../../db/types';
import { evaluate, type Verdict } from '../../engine/rules';
import { useLoadContext } from '../../ui/useTraining';
import { useWeekMode } from '../../ui/useWeekMode';
import { planLegLabel, planTimeLabel } from '../../ui/bits';
import TrainingTabs from './TrainingTabs';

/** Feste Wochentrainings (Nick, 24.12.): jede Woche gleich, Video + Ergänzung. */
const WEEKLY_PLANS = ['wk_upper_a', 'wk_upper_b', 'wk_legs', 'wk_core', 'wk_prehab'];
/** Routinen: stehen fest in der Woche (Vereinstag, Spieltag, MD-1, MD+1). */
const ROUTINE_PLANS = ['pre_activation', 'mobility_flow', 'recovery'];
/** Ergänzungen: nicht durch die Wochentrainings abgedeckt. */
const EXTRA_PLANS = ['erg_speed', 'erg_legs', 'erg_cardio', 'pullup_program', 'prep_stages', 'joker_md1', 'comeback_week'];
const DIY_ICON: Record<DiyKind, string> = { upper: '💪', legs: '🦵', core: '🧱', speed: '🔥', prehab: '🛡️', zone2: '🏃' };
const RANK: Record<Verdict, number> = { ok: 0, caution: 1, avoid: 2 };

export default function Plans() {
  const plans = useLiveQuery(async () => (await db.plans.toArray()).filter((p) => !p.hidden && !p.archived && !p.diy));
  const lc = useLoadContext();
  const wm = useWeekMode();
  const cw = useComputedWeek();
  if (!plans || !lc || !wm) return null;
  const rec = recommendedKind(cw?.days[0]);
  const card = (p: Plan) => {
    const best = p.sessions.map((s) => evaluate(p, s, lc.ctx).verdict).sort((a, b) => RANK[a] - RANK[b])[0];
    const badge = best === 'avoid' ? { cls: 'danger', text: 'Heute nicht' }
      : best === 'caution' ? { cls: 'warn', text: 'Eingeschränkt' } : undefined;
    const video = p.sessions.some((s) => s.video != null) || p.videoPicks?.length || p.videos?.length;
    return (
      <Link key={p.id} to={`/training/plan/${p.id}`} className="card" style={{ display: 'block', padding: '12px 16px' }}>
        <div className="row" style={{ justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
          <b>{p.name}</b>
          {badge ? <span className={`pill ${badge.cls}`}>{badge.text}</span> : <span className="okdot" title="Passt heute" aria-label="Passt heute" />}
        </div>
        <div className="small muted" style={{ marginTop: 4 }}>{planTimeLabel(p)} · Beine {planLegLabel(p)}{video ? ' · ▶ Video' : ''}</div>
      </Link>
    );
  };
  const pick = (ids: string[]) => ids.map((id) => plans.find((p) => p.id === id)).filter((p): p is Plan => !!p);
  const listed = new Set([...WEEKLY_PLANS, ...ROUTINE_PLANS, ...EXTRA_PLANS]);
  const archive = plans.filter((p) => !listed.has(p.id)).sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const extras = pick(EXTRA_PLANS).filter((p) => p.id !== 'prep_stages' || wm.phase === 'prep');
  const head = (t: string) => <h3 className="small muted full" style={{ margin: '12px 4px 8px' }}>{t}</h3>;
  return (
    <>
      <TrainingTabs />
      <section className="diy-hero full" aria-label="DIY-Training">
        <div className="diy-hero-h"><span>🛠️</span><b>DIY-Training</b><span className="small" style={{ marginLeft: 'auto', opacity: .85 }}>★ = heute</span></div>
        <div className="diy-hero-grid">
          {DIY_KINDS.map((k) => <Link key={k} to={`/training/diy/${k}`} className={`diy-tile${k === rec ? ' main' : ''}`}><span aria-hidden="true">{DIY_ICON[k]}</span>{DIY_TITLE[k].replace(' DIY', '')}{k === rec ? ' ★' : ''}</Link>)}
        </div>
      </section>
      {head('WOCHENTRAINING')}
      <div className="wide-grid">{pick(WEEKLY_PLANS).map(card)}</div>
      {head('ROUTINEN')}
      <div className="wide-grid">{pick(['pre_activation']).map(card)}
      <Link to="/matchday" className="card" style={{ display: 'block', padding: '12px 16px' }}>
        <div className="row" style={{ justifyContent: 'space-between', gap: 8 }}><b>Pre-Match-Routine</b><span className="okdot" aria-label="Passt" /></div>
        <div className="small muted" style={{ marginTop: 4 }}>10 Min · FIFA 11+ Teil 1 + 3</div>
      </Link>
      {pick(['mobility_flow', 'recovery']).map(card)}</div>
      {head('ERGÄNZUNGEN')}
      <div className="wide-grid">{extras.map(card)}</div>
      <details className="card full" style={{ padding: '12px 16px' }}>
        <summary><b>Archiv</b> <span className="small muted">{archive.length}</span></summary>
        <div className="wide-grid">{archive.map(card)}</div>
      </details>
    </>
  );
}
