import { useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { startWorkout } from '../../db/workouts';
import { evaluate } from '../../engine/rules';
import type { Plan } from '../../db/types';
import { useLoadContext } from '../../ui/useTraining';
import { VerdictPill } from '../../ui/bits';
import { usePace } from '../../ui/usePace';
import { paceText } from '../../engine/pace';
import { planPosition } from '../../engine/planProgress';

export default function RunPlanDetail() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const plan = useLiveQuery(() => db.runPlans.get(id), [id]);
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const start = useLiveQuery(async () => ((await db.settings.get(`${id}Start`))?.value as string) ?? '', [id]);
  const finished = useLiveQuery(async () => (await db.workouts.where('planId').equals(id).toArray()).filter((w) => w.finishedAt), [id]);
  const done = finished && new Set(finished.map((w) => w.sessionKey));
  const sources = useLiveQuery(async () => (plan ? (await db.sources.bulkGet(plan.sources)).filter(Boolean) : []), [plan]);
  const lc = useLoadContext();
  const pace = usePace();
  if (!plan || !exercises || !done || !lc || start === undefined || !pace) return null;
  const lastDone = finished!.map((w) => w.finishedAt!).sort().pop();
  const pos = planPosition(plan.weeks, done, start || undefined, lastDone);
  const current = done.size || start ? pos.week : undefined;
  const total = plan.weeks.reduce((n, w) => n + w.runs.length, 0);
  return (
    <>
      <h2 style={{ fontSize: 24, margin: '0 0 4px' }}>{plan.name}</h2>
      <p className="small muted">{plan.prerequisites}</p>
      <div className="card">
        <h2>Grundregeln</h2>
        <ul style={{ margin: 0, paddingLeft: 18 }}>{plan.principles.map((p, i) => <li key={i} className="small">{p}</li>)}</ul>
        <label>Startdatum (Montag von Woche 1)</label>
        <input type="date" value={start} onChange={(e) => db.settings.put({ key: `${id}Start`, value: e.target.value })} />
        <p className="small muted" style={{ marginBottom: 0 }}>{done.size} von {total} Läufen erledigt{current && current >= 1 && current <= plan.weeks.length ? ` · weiter mit Woche ${current}` : ''}</p>
        {pos.repeat && <div className="notice small" style={{ marginTop: 8 }}>{pos.pauseDays} Tage ohne Lauf aus diesem Plan: Wiederhole zuerst Woche {pos.week}, dann geht es normal weiter.</div>}
        {!pos.repeat && pos.behind >= 1 && <div className="notice small" style={{ marginTop: 8 }}>Nach Kalender wärst du in Woche {pos.calendarWeek}. Der Plan springt nach einer Pause nicht weiter, sondern macht bei Woche {pos.week} weiter. Ein Zieltermin verschiebt sich dann entsprechend.</div>}
        <p className="small muted" style={{ marginBottom: 0 }}>Spiele und Vereinstrainings haben Vorrang: Die Ampel an jedem Lauf rechnet sie ein. Planungsregel der App.</p>
      </div>
      {plan.weeks.map((w) => (
        <div key={w.n} className="card" style={current === w.n ? { borderColor: 'var(--accent)' } : undefined}>
          <h2>Woche {w.n} · {w.focus}</h2>
          <ul className="list">{w.runs.map((r, i) => {
            const key = `w${w.n}-${i}`;
            const ex = exercises.find((e) => e.id === r.exerciseId)!;
            const pseudo: Plan = { id, name: r.label, method: 'endurance', goal: '', durationMin: 0, intensity: /hart|Renn/.test(r.intensity) ? 'hoch' : /zügig/.test(r.intensity) ? 'mittel' : 'niedrig', legLoad: ex.legLoad, impact: ex.impact, recovery: '', sources: [], sessions: [] };
            const ev = evaluate(pseudo, undefined, lc.ctx);
            const pt = r.zone ? paceText(r.zone, pace.zones) : null;
            return (
              <li key={key}>
                <div style={{ flex: 1 }}>
                  <b className="small">{done.has(key) ? '✓ ' : ''}{r.label}: {r.amount}</b>
                  <div className="small muted">{r.intensity}{r.note ? ` · ${r.note}` : ''}</div>
                  {pt && <div className="small" style={{ color: 'var(--accent)' }}>Pace {pt}{r.note?.includes('HM-Tempo') && pace.zones ? ` (HM-Tempo: ${paceText('HM', pace.zones)})` : ''}</div>}
                </div>
                {done.has(key) ? <span className="pill ok">erledigt</span> : (
                  <button className="btn" style={{ minHeight: 40 }} title={ev.reasons.map((x) => x.text).join(' ')}
                    onClick={async () => nav(`/training/workout/${await startWorkout({ exercise: ex, planId: id, sessionKey: key, title: `${plan.name} · W${w.n}: ${r.label}`, target: `${r.amount}, ${r.intensity}${pt ? `, Pace ${pt}` : ''}${r.note ? `, ${r.note}` : ''}` })}`)}>
                    Start {ev.verdict !== 'ok' && <VerdictPill v={ev.verdict} />}
                  </button>
                )}
              </li>
            );
          })}</ul>
        </div>
      ))}
      {sources && <div className="card"><h2>Grundlage</h2>{sources.map((s) => <p key={s!.id} className="small" style={{ margin: '4px 0' }}><b>{s!.authors} ({s!.year || 'o. J.'})</b>: {s!.supports}</p>)}
        <p className="small muted">Der Wochenaufbau selbst ist ein praxisüblicher Plan, keine in Studien geprüfte Vorlage.</p></div>}
    </>
  );
}
