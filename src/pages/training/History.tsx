import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import TrainingTabs from './TrainingTabs';
import LineChart from '../../ui/LineChart';
import { loadEntries, loadTrend, weeklyLoads } from '../../engine/load';
import { fmtDay } from '../../ui/format';
import { LOAD_LABEL } from '../../ui/bits';

export default function History() {
  const data = useLiveQuery(async () => {
    const workouts = (await db.workouts.toArray()).filter((w) => w.finishedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const logs = await db.setLogs.toArray();
    const exercises = await db.exercises.toArray();
    // Bestleistungen je Übung aus abgehakten Sätzen
    const prs = exercises.map((e) => {
      const done = logs.filter((l) => l.exerciseId === e.id && l.done && workouts.some((w) => w.id === l.workoutId));
      if (!done.length) return null;
      const maxW = Math.max(0, ...done.map((l) => l.weightKg ?? 0));
      const maxR = Math.max(0, ...done.map((l) => l.reps ?? 0));
      const maxS = Math.max(0, ...done.map((l) => l.seconds ?? 0));
      return { e, maxW, maxR, maxS, sessions: new Set(done.map((l) => l.workoutId)).size };
    }).filter(Boolean) as { e: { id: string; name: string }; maxW: number; maxR: number; maxS: number; sessions: number }[];
    const teamLoads = await db.teamLoads.toArray();
    return { workouts, logs, prs, teamLoads };
  });
  if (!data) return null;
  const now = new Date();
  const weeks = [3, 2, 1, 0].map((ago) => {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) - ago * 7);
    const end = new Date(start); end.setDate(start.getDate() + 7);
    const ws = data.workouts.filter((w) => new Date(w.startedAt) >= start && new Date(w.startedAt) < end);
    return { label: ago === 0 ? 'diese' : `-${ago}`, n: ws.length, min: ws.reduce((s, w) => s + (w.durationMin ?? 0), 0) };
  });
  const maxN = Math.max(1, ...weeks.map((w) => w.n));
  return (
    <>
      <TrainingTabs />
      <Link to="/progress" className="card" style={{ display: 'block' }}>
        <div className="row" style={{ justifyContent: 'space-between' }}><b>Tests &amp; Ziele</b><span className="small" style={{ textDecoration: 'underline' }}>öffnen</span></div>
        <div className="small muted">Sprint, Sprung, Klimmzüge, 5 km und mehr mit Diagrammen, dazu Phase und Laufziel.</div>
      </Link>
      <div className="card">
        <h2>Trainingshäufigkeit (Zusatzeinheiten pro Woche)</h2>
        <div className="row" style={{ alignItems: 'flex-end', height: 90, gap: 10 }}>
          {weeks.map((w) => (
            <div key={w.label} style={{ flex: 1, textAlign: 'center' }}>
              <div className="small"><b>{w.n}</b></div>
              <div style={{ height: (w.n / maxN) * 50 + 2, background: 'var(--accent)', borderRadius: 6, margin: '4px 0' }} />
              <div className="small muted">{w.label}</div>
            </div>
          ))}
        </div>
      </div>
      {(() => {
        const entries = loadEntries(data.teamLoads, data.workouts);
        if (entries.length === 0) return (
          <div className="card"><h2>Belastung (Session-RPE)</h2><p className="small muted" style={{ margin: 0 }}>Noch keine Werte. Nach jedem Vereinstraining oder Spiel fragt das Cockpit Minuten und Anstrengung ab, eigene Einheiten zählen mit Dauer × RPE.</p></div>);
        const t = loadTrend(entries);
        return (
          <div className="card">
            <h2>Belastung pro Woche (Session-RPE)</h2>
            <LineChart points={weeklyLoads(entries)} format={(v) => `${Math.round(v)} AU`} label="Wochenbelastung" height={140} />
            <p className="small" style={{ margin: '6px 0' }}>Letzte 7 Tage: <b>{Math.round(t.week)} AU</b>{t.avg != null ? ` · Schnitt der 3 Wochen davor: ${Math.round(t.avg)} AU (${t.change! >= 0 ? '+' : ''}${Math.round(t.change! * 100)} %)` : ''}</p>
            <p className="small muted" style={{ margin: 0 }}>Belastung = Minuten × Anstrengung 1–10 (Session-RPE, Foster 2001). Mehr als +50 % markiert die App als Hinweis (Planungsregel). Als feste Verletzungsampel ist so ein Verhältnis umstritten (Impellizzeri 2020).</p>
          </div>);
      })()}
      {data.prs.length > 0 && (
        <div className="card">
          <h2>Persönliche Bestleistungen</h2>
          <ul className="list small">{data.prs.map((p) => (
            <li key={p.e.id}><Link to={`/training/exercise/${p.e.id}`}>{p.e.name}</Link>
              <span>{[p.maxW ? `${p.maxW} kg` : '', p.maxR ? `${p.maxR} Wdh.` : '', p.maxS ? `${p.maxS} s` : ''].filter(Boolean).join(' · ')}</span></li>
          ))}</ul>
        </div>
      )}
      <div className="card">
        <h2>Einheiten</h2>
        {data.workouts.length === 0 && <p className="small muted">Noch keine abgeschlossene Einheit.</p>}
        <ul className="list">{data.workouts.map((w) => {
          const sets = data.logs.filter((l) => l.workoutId === w.id && l.done).length;
          return (
            <li key={w.id}><Link to={`/training/workout/${w.id}`} style={{ flex: 1 }}>
              <b className="small">{w.title}</b>
              <div className="small muted">{fmtDay(w.startedAt)} · {w.durationMin} Min · RPE {w.rpe ?? '–'} · {sets} Sätze · Beine {LOAD_LABEL[w.legLoad]}</div>
            </Link><span className="muted">›</span></li>
          );
        })}</ul>
      </div>
    </>
  );
}
