import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { evaluate } from '../../engine/rules';
import { startWorkout } from '../../db/workouts';
import { useEquipment, useLoadContext } from '../../ui/useTraining';
import { LOAD_LABEL, VerdictBox } from '../../ui/bits';
import { usePace } from '../../ui/usePace';
import { paceText } from '../../engine/pace';
import { useActiveHistory } from '../../ui/useHistory';
import { planNotes } from '../../engine/history';
import HistoryNotes from '../../ui/HistoryNotes';
import VideoEmbed from '../../ui/VideoEmbed';
import videoLib from '../../../content/videos.json';
import PlaylistPicks from '../../ui/PlaylistPicks';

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
  if (!plan || !exercises || !lc || !eq) return null;
  const exName = (eid: string) => exercises.find((e) => e.id === eid)?.name ?? eid;
  const missingEq = new Set(plan.sessions.flatMap((s) => s.items).flatMap((i) => exercises.find((e) => e.id === i.exerciseId)?.equipment ?? []).filter((q) => !eq.has(q)));
  return (
    <>
      <h2 style={{ fontSize: 24, margin: '0 0 4px' }}>{plan.name}</h2>
      <p className="small muted">{plan.goal}</p>
      <div className="card small">
        <ul className="list">
          <li><span className="muted">Dauer</span><span>ca. {plan.durationMin} Min</span></li>
          <li><span className="muted">Intensität</span><span>{plan.intensity}</span></li>
          <li><span className="muted">Beinbelastung</span><span>{LOAD_LABEL[plan.legLoad]}</span></li>
          <li><span className="muted">Regeneration</span><span style={{ textAlign: 'right', maxWidth: '65%' }}>{plan.recovery}</span></li>
        </ul>
        {missingEq.size > 0 && <div className="notice error">Fehlendes Equipment: {[...missingEq].join(', ')}</div>}
      </div>
      <HistoryNotes notes={history ? planNotes(plan, exercises, history) : []} />
      {plan.sessions.map((s) => {
        const ev = evaluate(plan, s, lc.ctx);
        return (
          <div className="card" key={s.key}>
            <h2>{s.name}</h2>
            <VerdictBox ev={ev} />
            <ul className="list">{s.items.map((it, i) => (
              <li key={i}><Link to={`/training/exercise/${it.exerciseId}`} style={{ flex: 1 }}><b className="small">{i + 1}. {exName(it.exerciseId)}</b>{it.note && <div className="small muted">{it.note}</div>}{(() => { const z = exercises?.find((e) => e.id === it.exerciseId)?.zone; const t = z ? paceText(z, pace?.zones ?? null) : null; return t ? <div className="small" style={{ color: 'var(--accent)' }}>Pace {t}</div> : null; })()}</Link>
                <span className="small muted" style={{ textAlign: 'right' }}>{it.sets} × {it.reps}<br />Pause {it.rest}</span></li>
            ))}</ul>
            <button className={`btn block ${ev.verdict === 'avoid' ? '' : 'primary'}`} style={{ marginTop: 12 }} disabled={missingEq.size > 0}
              onClick={async () => nav(`/training/workout/${await startWorkout({ plan, sessionKey: s.key })}`)}>
              {ev.verdict === 'avoid' ? 'Trotzdem starten' : 'Training starten'}
            </button>
          </div>
        );
      })}
      {plan.videos && plan.videos.length > 0 && (
        <div className="card">
          <h2>Zum Mitmachen (optional)</h2>
          <p className="small muted" style={{ marginTop: 0 }}>Videos als Alternative oder Ergänzung. Sie sind keine Studie; die Hinweise zu Spieltag und Belastung oben gelten trotzdem.</p>
          {plan.videos.map((v) => <VideoEmbed key={v} id={v} title={VIDEO_TITLES.get(v)} />)}
        </div>
      )}
      <PlaylistPicks use={plan.id} />
      {sources && <div className="card"><h2>Grundlage</h2>{sources.map((s) => <p key={s!.id} className="small" style={{ margin: '4px 0' }}><b>{s!.authors} ({s!.year || 'o. J.'})</b>: {s!.supports}</p>)}</div>}
    </>
  );
}
