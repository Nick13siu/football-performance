import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { evaluate } from '../../engine/rules';
import { startWorkout } from '../../db/workouts';
import { useEquipment, useLoadContext } from '../../ui/useTraining';
import { VerdictBox, planLegLabel, planTimeLabel } from '../../ui/bits';
import { usePace } from '../../ui/usePace';
import { paceText } from '../../engine/pace';
import { useActiveHistory } from '../../ui/useHistory';
import { planNotes } from '../../engine/history';
import HistoryNotes from '../../ui/HistoryNotes';
import VideoEmbed, { useOnline } from '../../ui/VideoEmbed';
import SessionVideos, { sessionVideos } from '../../ui/SessionVideos';
import BaseVideo from '../../ui/BaseVideo';
import videoLib from '../../../content/videos.json';
import PlaylistPicks from '../../ui/PlaylistPicks';
import { scaleSession } from '../../engine/scalePlan';
import { PRESETS } from '../../engine/loadPresets';
import type { ItemLoad } from '../../db/types';

const VIDEO_TITLES = new Map(videoLib.flatMap((c) => c.videos.map((v) => [v.id, v.title ?? 'Video'] as const)));

export default function PlanDetail() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const plan = useLiveQuery(() => db.plans.get(id), [id]);
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const sources = useLiveQuery(async () => (plan ? (await db.sources.bulkGet(plan.sources)).filter(Boolean) : []), [plan]);
  const lc = useLoadContext();
  const eq = useEquipment();
  const pace = usePace();
  const history = useActiveHistory();
  const [minutes, setMinutes] = useState<number | undefined>();
  const [pick, setPick] = useState<string | undefined>();
  const [view, setView] = useState<Record<string, 'ex' | 'video'>>({});
  const online = useOnline();
  const related = useLiveQuery(async () => (plan?.related?.length ? (await db.plans.bulkGet(plan.related)).filter((p) => p && !p.hidden) : []), [plan]);
  if (plan?.mergedInto) return <Navigate to={`/training/plan/${plan.mergedInto}`} replace />;
  if (plan?.diy) return <Navigate to={`/training/diy/${plan.diy}`} replace />;
  if (!plan || !exercises || !lc || !eq) return null;
  const curKey = pick ?? plan.sessions[0].key;
  const chipOrder = plan.versions ? [...plan.sessions].sort((a, b) => (Number(a.key) || 99) - (Number(b.key) || 99)) : plan.sessions;
  const exName = (eid: string) => exercises.find((e) => e.id === eid)?.name ?? eid;
  const missingEq = new Set(plan.sessions.filter((s) => !plan.versions || s.key === curKey).flatMap((s) => s.items).flatMap((i) => exercises.find((e) => e.id === i.exerciseId)?.equipment ?? []).filter((q) => !eq.has(q)));
  return (
    <>
      <h2 style={{ fontSize: 24, margin: '0 0 4px' }}>{plan.name}</h2>
      <p className="small muted">{plan.goal}</p>
      <div className="card small">
        <ul className="list">
          <li><span className="muted">Dauer</span><span>{plan.sessions.length > 1 ? planTimeLabel(plan) : `ca. ${planTimeLabel(plan)}`}</span></li>
          <li><span className="muted">Intensität</span><span>{plan.intensity}</span></li>
          <li><span className="muted">Beinbelastung</span><span>{planLegLabel(plan)}</span></li>
          <li><span className="muted">Regeneration</span><span style={{ textAlign: 'right', maxWidth: '65%' }}>{plan.recovery}</span></li>
        </ul>
        {missingEq.size > 0 && <div className="notice error">Fehlendes Equipment: {[...missingEq].join(', ')}</div>}
      </div>
      <HistoryNotes notes={history ? planNotes(plan, exercises, history) : []} />
      {plan.durationMin > 15 && !plan.versions && <div className="chips" style={{ marginBottom: 8 }}>
        {[undefined, 45, 30, 15].filter((m) => m == null || m < plan.durationMin).map((m) => <button key={m ?? 0} className={`chip ${minutes === m ? 'on' : ''}`} onClick={() => setMinutes(m)}>{m == null ? `Voll (${plan.durationMin})` : `${m} Min`}</button>)}
      </div>}
      {related && related.length > 0 && <p className="small" style={{ margin: '0 4px 8px' }}>Dazu: {related.map((r, i) => <span key={r!.id}>{i > 0 && ' · '}<Link to={`/training/plan/${r!.id}`} style={{ textDecoration: 'underline' }}>{r!.name}</Link></span>)}</p>}
      {(plan.sessions.length > 2 || (plan.versions && plan.sessions.length > 1)) && <div className="chips" style={{ marginBottom: 8 }}>{chipOrder.map((s, i) => <button key={s.key} className={`chip ${curKey === s.key ? 'on' : ''}`} onClick={() => setPick(s.key)}>{s.name.replace(/^Sprunggelenk & Wade /, 'Sprunggelenk ') || `Einheit ${i + 1}`}</button>)}</div>}
      {plan.sessions.filter((s) => (plan.sessions.length <= 2 && !plan.versions) || s.key === curKey).map((s) => {
        const ev = evaluate(plan, s, lc.ctx);
        const have = lc.home ? new Set(lc.home.equipment) : undefined;
        const sc = scaleSession(s, exercises, { minutes, readiness: lc.readiness, have, planMinutes: s.durationMin ?? plan.durationMin });
        const seen = new Set<ItemLoad>();
        return (
          <div className="card" key={s.key}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}><h2>{s.name}</h2>{plan.sessions.length > 1 && !plan.versions && <span className="small muted">{s.durationMin ?? plan.durationMin} Min</span>}</div>
            <VerdictBox ev={ev} />
            {s.video != null && <BaseVideo n={s.video} />}
            {s.video != null && <h3 className="small muted" style={{ margin: '4px 0' }}>DAZU</h3>}
            {(() => { const vids = sessionVideos(plan, s.key, have ?? eq); return vids.length > 0 && (
              <div className="chips" style={{ margin: '8px 0' }}>
                <button className={`chip ${view[s.key] !== 'video' || !online ? 'on' : ''}`} onClick={() => setView({ ...view, [s.key]: 'ex' })}>Übungen</button>
                <button className={`chip ${view[s.key] === 'video' && online ? 'on' : ''}`} onClick={() => setView({ ...view, [s.key]: 'video' })}>▶ Video {vids.length}</button>
              </div>); })()}
            {view[s.key] === 'video' && !online && <div className="small muted" style={{ marginBottom: 6 }}>Offline: Übungen statt Video.</div>}
            {view[s.key] === 'video' && online && sessionVideos(plan, s.key, have ?? eq).length > 0 ? <SessionVideos plan={plan} sessionKey={s.key} list={sessionVideos(plan, s.key, have ?? eq)} /> : <>
            {sc.blocked ? <div className="notice small">{sc.blocked} <Link to="/training/plan/mobility_flow" style={{ textDecoration: 'underline' }}>Mobility</Link></div> : <>
            <ul className="list">{sc.items.map((it, i) => {
              const info = it.load && it.load in PRESETS && !seen.has(it.load) ? PRESETS[it.load as keyof typeof PRESETS].info : undefined;
              if (it.load) seen.add(it.load);
              return (
              <li key={i}><div style={{ flex: 1 }}><Link to={`/training/exercise/${it.exerciseId}`}><b className="small">{i + 1}. {exName(it.exerciseId)}</b></Link>
                {it.swappedFrom && <div className="small muted">statt {exName(it.swappedFrom)}</div>}
                {it.note && <div className="small muted">{it.note}</div>}
                {(() => { const z = exercises?.find((e) => e.id === it.exerciseId)?.zone; const t = z ? paceText(z, pace?.zones ?? null) : null; return t ? <div className="small" style={{ color: 'var(--accent)' }}>Pace {t}</div> : null; })()}
                {info && <details className="small"><summary className="muted" style={{ cursor: 'pointer' }}>ℹ️ {PRESETS[it.load as keyof typeof PRESETS].name}</summary>{info}</details>}</div>
                <span className="small muted" style={{ textAlign: 'right' }}>{it.sets} × {it.reps}<br />Pause {it.rest}</span></li>
              );
            })}</ul>
            {sc.dropped.length > 0 && <div className="small muted" style={{ marginTop: 6 }}>Weggelassen: {sc.dropped.map((d) => `${exName(d.exerciseId)} (${d.why})`).join(', ')}</div>}
            {minutes && <div className="small muted">ca. {sc.minutes} Min</div>}
            </>}
            <button className={`btn block ${ev.verdict === 'avoid' ? '' : 'primary'}`} style={{ marginTop: 12 }} disabled={(missingEq.size > 0 && !have) || sc.items.length === 0}
              onClick={async () => nav(`/training/workout/${await startWorkout({ plan, sessionKey: s.key, items: sc.items })}`)}>
              {ev.verdict === 'avoid' ? 'Trotzdem starten' : 'Training starten'}
            </button>
            </>}
          </div>
        );
      })}
      {plan.videos && plan.videos.length > 0 && (
        <div className="card">
          <h2>Zum Mitmachen (optional)</h2>
          
          {plan.videos.map((v) => <VideoEmbed key={v} id={v} title={VIDEO_TITLES.get(v)} />)}
        </div>
      )}
      <PlaylistPicks use={plan.id} />
      {sources && <details className="card"><summary style={{ fontWeight: 700, cursor: 'pointer' }}>Quellen</summary>{sources.map((s) => <p key={s!.id} className="small" style={{ margin: '4px 0' }}><b>{s!.authors} ({s!.year || 'o. J.'})</b>: {s!.supports}</p>)}</details>}
    </>
  );
}
