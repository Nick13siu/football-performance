import { useHomes } from '../../ui/useHomes';
import { maxKgToday } from '../../engine/homes';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { exerciseStats, startWorkout } from '../../db/workouts';
import LineChart from '../../ui/LineChart';
import { EvidenceBadge, LOAD_LABEL, MediaPlaceholder, METHOD_LABEL } from '../../ui/bits';
import ExerciseAnim from '../../ui/anim/ExerciseAnim';
import { animFor } from '../../ui/anim/library';
import VideoEmbed from '../../ui/VideoEmbed';
import { paceText, ZONE_LABEL } from '../../engine/pace';
import { usePace } from '../../ui/usePace';
import { fmtDay } from '../../ui/format';
import { useEquipment } from '../../ui/useTraining';
import { useActiveHistory } from '../../ui/useHistory';
import { exerciseNotes } from '../../engine/history';
import HistoryNotes from '../../ui/HistoryNotes';
import { exerciseHistory, suggest } from '../../engine/progression';
import { useTrainingPrefs } from '../../ui/useTrainingPrefs';
import type { Exercise } from '../../db/types';

/** Häufigkeit je Methode; Quelle, wenn vorhanden, sonst Planungsregel der App. */
function frequency(ex: Exercise, k: string): { text: string; source?: string } {
  if (ex.id === 'copenhagen') return { text: '3× pro Woche in der Vorbereitung, 1× pro Woche in der Saison', source: 'Harøy 2019' };
  if (k === 'h' || k === 'i') return { text: 'Saison: 1× pro Woche hält die Kraft, Vorbereitung: 2× pro Woche für Zuwächse', source: 'Silva 2015' };
  if (k === 'e') return { text: '1–2× pro Woche, nicht am Tag vor dem Spiel', source: 'Planungsregel der App' };
  if (k === 'c' || k === 'p') return { text: '2–3× pro Woche', source: 'Planungsregel der App' };
  return { text: 'täglich möglich', source: 'Planungsregel der App' };
}
/** Bewegungstempo: aus den Technik-Hinweisen, sonst nach Methode. */
function tempo(ex: Exercise, k: string): string {
  const cue = ex.cues.find((c) => /\d\s*s\b/.test(c) && /ablassen|absenken|senken|halten|langsam/i.test(c));
  if (cue) return cue.replace(/\.$/, '');
  if (k === 'e') return 'jede Wdh. so schnell wie möglich';
  if (k === 'r' || k === 'm') return 'ruhig, ohne Schmerz';
  return 'kontrolliert, ohne Schwung';
}

export default function ExerciseDetail() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const ex = useLiveQuery(() => db.exercises.get(id), [id]);
  const groups = useLiveQuery(() => db.muscleGroups.toArray());
  const equipment = useLiveQuery(() => db.equipment.toArray());
  const sources = useLiveQuery(async () => (ex ? (await db.sources.bulkGet(ex.sources)).filter(Boolean) : []), [ex]);
  const stats = useLiveQuery(() => exerciseStats(id), [id]);
  const eq = useEquipment();
  const pace = usePace();
  const history = useActiveHistory();
  const prefs = useTrainingPrefs();
  const homes = useHomes();
  const hist = useLiveQuery(async () => exerciseHistory(await db.setLogs.where('exerciseId').equals(id).toArray(), new Map((await db.workouts.toArray()).map((w) => [w.id!, w.startedAt]))), [id]);
  const last = hist?.last;
  if (!ex || !groups || !equipment) return null;
  const gName = (m: string) => groups.find((g) => g.id === m)?.name ?? m;
  const missing = ex.equipment.filter((q) => eq && !eq.has(q));
  const unit = ex.unit === 'time' ? 's' : ex.unit === 'distance' ? 'm' : 'Wdh.';
  return (
    <>
      <h2 style={{ fontSize: 24, margin: '0 0 12px' }}>{ex.name}</h2>
      {animFor(ex.id) ? <ExerciseAnim anim={animFor(ex.id)!} height={220} legend caption={`Bewegungsablauf: ${ex.name}`} /> : <MediaPlaceholder name={ex.name} region={gName(ex.primary[0])} />}
      {ex.video && <VideoEmbed id={ex.video.id} start={ex.video.start} title={ex.video.title} />}
      {ex.zone && (
        <div className="notice small" style={{ marginBottom: 12 }}>
          <b>Pace-Vorgabe: {ZONE_LABEL[ex.zone]}</b>{' '}
          {paceText(ex.zone, pace?.zones ?? null) ?? <>– lege unter <Link to="/training/run" style={{ textDecoration: 'underline' }}>Laufen</Link> einmal ein Wettkampfergebnis fest.</>}
        </div>
      )}
      <HistoryNotes notes={history ? exerciseNotes(ex, history) : []} />
      <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
        <EvidenceBadge e={ex.evidence} />
        <span className="pill">Schwierigkeit {'●'.repeat(ex.difficulty)}{'○'.repeat(3 - ex.difficulty)}</span>
        <span className="pill">Beinbelastung {LOAD_LABEL[ex.legLoad]}</span>
        {ex.impact === 'high' && <span className="pill warn">Sprungbelastung</span>}
      </div>
      <div className="card">
        <h2>Ziel</h2><p className="small" style={{ margin: 0 }}>{ex.goal}</p>
        <ul className="list small" style={{ marginTop: 8 }}>
          <li><span className="muted">Hauptmuskeln</span><span>{ex.primary.map(gName).join(', ')}</span></li>
          {ex.secondary.length > 0 && <li><span className="muted">Unterstützend</span><span>{ex.secondary.map(gName).join(', ')}</span></li>}
          <li><span className="muted">Equipment</span><span>{ex.equipment.map((q) => equipment.find((e) => e.id === q)?.name ?? q).join(', ')}</span></li>
        </ul>
        {missing.length > 0 && <div className="notice error small">Fehlendes Equipment: {missing.join(', ')}</div>}
      </div>
      {Object.entries(ex.methods).map(([k, d]) => (
        <div className="card" key={k}>
          <h2>{METHOD_LABEL[k]}</h2>
          {(() => { const sg = suggest(ex, d!.reps, last ?? [], prefs?.stepKg ?? 2, k, maxKgToday(homes, prefs?.maxKg ?? 13), { daysSince: hist?.daysSince, earlier: hist?.earlier }); const f = frequency(ex, k); return (<>
          <div className="grid2 small">
            <div><span className="muted">Umfang</span><br /><b>{d!.sets} Sätze × {d!.reps}</b></div>
            <div><span className="muted">Pause (Dichte)</span><br /><b>{d!.rest}</b></div>
            <div><span className="muted">Intensität</span><br /><b>{d!.intensity}</b></div>
            <div><span className="muted">Gewicht</span><br /><b>{sg?.weightKg != null ? `${String(sg.weightKg).replace('.', ',')} kg` : ex.equipment.includes('dumbbells') ? (sg?.kind === 'start' ? 'Startgewicht finden' : 'laut Verlauf') : ex.equipment.includes('band') ? 'Band (so stark, dass die letzten Wdh. schwer sind)' : 'Körpergewicht'}</b></div>
            <div><span className="muted">Tempo</span><br /><b>{tempo(ex, k)}</b></div>
            <div><span className="muted">Häufigkeit</span><br /><b>{f.text}</b>{f.source && <span className="muted"> ({f.source})</span>}</div>
          </div>
          {sg && (sg.short ? <div className="small" style={{ margin: '8px 0 0' }}><b>{sg.short}</b><details className="muted"><summary>Warum genau?</summary>{sg.text}</details></div> : <p className="small muted" style={{ margin: '8px 0 0' }}>{sg.text}</p>)}
          </>); })()}
        </div>
      ))}
      <div className="card"><h2>Ausführung</h2><ol className="steps">{ex.steps.map((s, i) => <li key={i}>{s}</li>)}</ol></div>
      <div className="card"><h2>Häufige Fehler</h2><ul className="steps" style={{ paddingLeft: 20, margin: 0 }}>{ex.mistakes.map((s, i) => <li key={i} className="small">{s}</li>)}</ul></div>
      <div className="card"><h2>Technik-Hinweise</h2>{ex.cues.map((c, i) => <p key={i} className="small" style={{ margin: '4px 0' }}>„{c}“</p>)}
        <h2 style={{ marginTop: 12 }}>Steigerung</h2><p className="small" style={{ margin: 0 }}>{ex.progression.join(' → ')}</p></div>
      {stats && stats.sessions.length > 0 && (
        <div className="card">
          <h2>Dein Verlauf</h2>
          <div className="row small" style={{ gap: 16, marginBottom: 8, flexWrap: 'wrap' }}>
            {stats.bestWeight != null && <span>Bestes Gewicht: <b>{stats.bestWeight} kg</b>{stats.bestRepsAtBestWeight ? ` × ${stats.bestRepsAtBestWeight}` : ''}</span>}
            {stats.bestReps != null && <span>Meiste Wdh.: <b>{stats.bestReps}</b></span>}
            {stats.bestSeconds != null && <span>Längste Zeit: <b>{stats.bestSeconds} s</b></span>}
          </div>
          {(() => {
            const hasW = stats.bestWeight != null;
            const key = (l: { weightKg?: number; reps?: number; seconds?: number }) => (hasW ? l.weightKg : l.reps ?? l.seconds) ?? 0;
            const pts = stats.sessions.map((s) => ({ date: s.date, value: Math.max(...s.sets.map(key)) })).filter((p) => p.value > 0);
            const u = hasW ? 'kg' : stats.bestReps != null ? 'Wdh.' : 's';
            return pts.length > 0 ? <><div className="small muted">{hasW ? 'Schwerstes Gewicht' : stats.bestReps != null ? 'Meiste Wiederholungen' : 'Längste Zeit'} je Training</div><LineChart points={pts} format={(v) => `${Math.round(v * 10) / 10} ${u}`} label={ex.name} height={130} /></> : null;
          })()}
          <ul className="list small">{stats.sessions.slice(0, 8).map((s) => (
            <li key={s.workoutId}><span className="muted">{fmtDay(s.date)}</span><span>{s.sets.map((l) => `${l.reps ?? l.seconds ?? l.meters ?? '–'}${l.weightKg ? `×${l.weightKg}kg` : ''}`).join(' · ')} {unit}</span></li>
          ))}</ul>
        </div>
      )}
      {sources && sources.length > 0 && (
        <div className="card"><h2>Quellen</h2>{sources.map((s) => <p key={s!.id} className="small" style={{ margin: '4px 0' }}>{s!.authors} ({s!.year || 'o. J.'}): {s!.title}. <span className="muted">{s!.supports}</span></p>)}
          <Link to="/sources" className="small" style={{ textDecoration: 'underline' }}>Alle Quellen</Link></div>
      )}
      {ex.sources.length === 0 && <p className="small muted">Für diese Übung ist keine eigene Studie hinterlegt. Dosierung folgt den allgemeinen Prinzipien der jeweiligen Methode (Evidenz: {ex.evidence}).</p>}
      <button className="btn primary block" disabled={missing.length > 0} onClick={async () => nav(`/training/workout/${await startWorkout({ exercise: ex })}`)}>Diese Übung trainieren</button>
    </>
  );
}
