import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { Exercise, SetLog } from '../../db/types';
import { deleteWorkout, finishWorkout } from '../../db/workouts';
import { usePace } from '../../ui/usePace';
import { paceText } from '../../engine/pace';
import { suggest } from '../../engine/progression';
import { useTrainingPrefs } from '../../ui/useTrainingPrefs';

const parseRest = (rest?: string) => { const m = rest?.match(/(\d+(?:,\d+)?)/); if (!m) return 90; const n = Number(m[1].replace(',', '.')); return /min/i.test(rest!) ? Math.round(n * 60) : n; };

export default function Workout() {
  const { id = '' } = useParams();
  const wid = Number(id);
  const nav = useNavigate();
  const workout = useLiveQuery(() => db.workouts.get(wid), [wid]);
  const logs = useLiveQuery(() => db.setLogs.where('workoutId').equals(wid).toArray(), [wid]);
  const exercises = useLiveQuery(async () => {
    const ids = [...new Set((logs ?? []).map((l) => l.exerciseId))];
    return (await db.exercises.bulkGet(ids)).filter(Boolean) as Exercise[];
  }, [logs]);
  const plan = useLiveQuery(async () => (workout?.planId ? db.plans.get(workout.planId) : undefined), [workout]);
  const previous = useLiveQuery(async () => {
    const out = new Map<string, SetLog[]>();
    for (const e of exercises ?? []) {
      const all = (await db.setLogs.where('exerciseId').equals(e.id).toArray()).filter((l) => l.done && l.workoutId !== wid);
      const last = Math.max(-1, ...all.map((l) => l.workoutId));
      if (last >= 0) out.set(e.id, all.filter((l) => l.workoutId === last).sort((a, b) => a.setIndex - b.setIndex));
    }
    return out;
  }, [exercises]);
  const pace = usePace();
  const prefs = useTrainingPrefs();
  const [timer, setTimer] = useState<number | null>(null);
  const [rpe, setRpe] = useState<number | undefined>();
  const [notes, setNotes] = useState('');
  useEffect(() => {
    if (timer == null) return;
    if (timer <= 0) { navigator.vibrate?.(300); setTimer(null); return; }
    const t = setTimeout(() => setTimer(timer - 1), 1000);
    return () => clearTimeout(t);
  }, [timer]);
  if (!workout || !logs || !exercises) return null;
  const items = plan?.sessions.find((s) => s.key === workout.sessionKey)?.items;
  const order = [...new Set([...logs].sort((a, b) => a.id! - b.id!).map((l) => l.exerciseId))];
  const doneCount = logs.filter((l) => l.done).length;
  const finished = !!workout.finishedAt;
  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <div><b>{workout.title}</b>{workout.target && <div className="small">Vorgabe: {workout.target}</div>}<div className="small muted">{doneCount}/{logs.length} Sätze{finished ? ` · abgeschlossen, ${workout.durationMin} Min, RPE ${workout.rpe ?? '–'}` : ''}</div></div>
      </div>
      {order.map((eid) => {
        const ex = exercises.find((e) => e.id === eid);
        if (!ex) return null;
        const item = items?.find((i) => i.exerciseId === eid);
        const target = item ? `${item.sets} × ${item.reps}` : Object.values(ex.methods)[0] ? `${Object.values(ex.methods)[0]!.sets} × ${Object.values(ex.methods)[0]!.reps}` : '';
        const rest = item?.rest ?? Object.values(ex.methods)[0]?.rest;
        const prev = previous?.get(eid);
        const sug = suggest(ex, item?.reps ?? Object.values(ex.methods)[0]?.reps ?? '', prev ?? [], prefs?.stepKg ?? 2, Object.keys(ex.methods)[0], prefs?.maxKg);
        const sugKg = sug?.weightKg;
        const isRun = ex.unit === 'run';
        const primaryField = ex.unit === 'time' || isRun ? 'seconds' : ex.unit === 'distance' ? 'meters' : 'reps';
        const primaryLabel = isRun ? 'Minuten' : ex.unit === 'time' ? 'Sek.' : ex.unit === 'distance' ? 'Meter' : 'Wdh.';
        const toInput = (v?: number) => (v == null ? '' : isRun ? Math.round(v / 60) : v);
        const fromInput = (v: string) => (v === '' ? undefined : isRun ? Number(v) * 60 : Number(v));
        return (
          <div className="card" key={eid}>
            <div className="row" style={{ justifyContent: 'space-between' }}><Link to={`/training/exercise/${eid}`}><b>{ex.name}</b></Link><span className="small muted">Pause {rest}</span></div>
            {ex.zone && paceText(ex.zone, pace?.zones ?? null) && <div className="small" style={{ color: 'var(--accent)', marginTop: 4 }}>Pace {paceText(ex.zone, pace?.zones ?? null)}</div>}
            <div className="small muted" style={{ margin: '4px 0 10px' }}>Ziel: {target}{item?.note ? ` · ${item.note}` : ''}{prev ? ` · Letztes Mal: ${prev.map((l) => `${toInput(l[primaryField] as number | undefined) || '–'}${l.weightKg ? `×${l.weightKg}kg` : ''}${l.meters && isRun ? ` (${l.meters / 1000} km)` : ''}`).join(', ')}` : ''}</div>
            {sug && <div className="notice small" style={{ marginBottom: 10 }}><b>Heute: {sugKg != null ? `${String(sugKg).replace('.', ',')} kg × ` : ''}{sug.target}</b><br /><span className="muted">{sug.text}</span></div>}
            <div className={`setrow small muted ${isRun ? '' : 'rir'}`}><span>#</span><span>{primaryLabel}</span><span>{isRun ? 'km (opt.)' : 'kg (opt.)'}</span>{!isRun && <span title="Wiederholungen in Reserve">RIR</span>}<span /></div>
            {logs.filter((l) => l.exerciseId === eid).sort((a, b) => a.setIndex - b.setIndex).map((l) => (
              <div className={`setrow ${isRun ? '' : 'rir'}`} key={l.id}>
                <span className="small muted">{l.setIndex + 1}</span>
                <input type="number" inputMode="numeric" disabled={finished} value={toInput(l[primaryField] as number | undefined)} placeholder={String(toInput(prev?.[l.setIndex]?.[primaryField] as number | undefined))}
                  onChange={(e) => db.setLogs.update(l.id!, { [primaryField]: fromInput(e.target.value) })} />
                {isRun
                  ? <input type="number" inputMode="decimal" step="0.1" disabled={finished} value={l.meters != null ? l.meters / 1000 : ''} onChange={(e) => db.setLogs.update(l.id!, { meters: e.target.value === '' ? undefined : Math.round(Number(e.target.value) * 1000) })} />
                  : <input type="number" inputMode="decimal" step="0.5" disabled={finished} value={l.weightKg ?? ''} placeholder={String(sugKg ?? prev?.[l.setIndex]?.weightKg ?? '')}
                  onChange={(e) => db.setLogs.update(l.id!, { weightKg: e.target.value === '' ? undefined : Number(e.target.value) })} />}
                {!isRun && <select aria-label="Wiederholungen in Reserve" disabled={finished} value={l.rir ?? ''} onChange={(e) => db.setLogs.update(l.id!, { rir: e.target.value === '' ? undefined : Number(e.target.value) })} style={{ minHeight: 44, padding: '0 4px', textAlign: 'center' }}>
                  <option value="">–</option>{[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n === 4 ? '4+' : n}</option>)}
                </select>}
                <button className={`check ${l.done ? 'on' : ''}`} disabled={finished} aria-label="Satz erledigt" onClick={async () => {
                  const patch: Partial<SetLog> = { done: !l.done };
                  // Leeres Feld beim Abhaken: Wert vom letzten Mal übernehmen
                  if (!l.done && l[primaryField] == null && prev?.[l.setIndex]?.[primaryField] != null) patch[primaryField] = prev[l.setIndex][primaryField] as number;
                  if (!l.done && l.weightKg == null && (sugKg ?? prev?.[l.setIndex]?.weightKg) != null) patch.weightKg = sugKg ?? prev![l.setIndex].weightKg;
                  await db.setLogs.update(l.id!, patch);
                  if (!l.done && !isRun) setTimer(parseRest(rest));
                }}>✓</button>
              </div>
            ))}
            {!isRun && !finished && <div className="small muted" style={{ marginTop: 2 }}>RIR = Wiederholungen, die du noch geschafft hättest (0 = am Limit). Optional, hilft bei der Steigerung.</div>}
            {!finished && <button className="btn" style={{ minHeight: 36, marginTop: 4 }} onClick={() => {
              const n = logs.filter((x) => x.exerciseId === eid).length;
              db.setLogs.add({ workoutId: wid, exerciseId: eid, setIndex: n, done: false });
            }}>+ Satz</button>}
          </div>
        );
      })}
      {!finished ? (
        <div className="card">
          <h2>Abschließen</h2>
          <label>Wie anstrengend war die Einheit insgesamt? (RPE 1–10)</label>
          <div className="chips">{Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <button key={n} className={`chip ${rpe === n ? 'on' : ''}`} onClick={() => setRpe(n)}>{n}</button>)}</div>
          <p className="small muted" style={{ marginTop: 0 }}>1–2 sehr leicht · 5 mittel · 7–8 schwer · 10 maximal</p>
          <label>Notizen</label>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="z. B. Knie ok, Klimmzüge leichter als letzte Woche" />
          <div className="grid2" style={{ marginTop: 12 }}>
            <button className="btn" onClick={async () => { if (confirmDelete()) { await deleteWorkout(wid); nav('/training'); } }}>Verwerfen</button>
            <button className="btn primary" disabled={doneCount === 0} onClick={async () => { await finishWorkout(wid, rpe, notes); nav('/training/history'); }}>Speichern</button>
          </div>
        </div>
      ) : workout.notes && <div className="card"><h2>Notizen</h2><p className="small">{workout.notes}</p></div>}
      {timer != null && <button className="timer" onClick={() => setTimer(null)}>Pause {Math.floor(timer / 60)}:{String(timer % 60).padStart(2, '0')} ✕</button>}
    </>
  );
}

function confirmDelete() { return window.confirm('Training verwerfen? Die eingetragenen Sätze werden gelöscht.'); }
