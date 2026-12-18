import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { healthReport } from '../engine/summary';
import { COMPLAINT_LABEL } from '../engine/readiness';

const ILL: Record<string, string> = { above: 'nur oberhalb des Halses', below: 'unterhalb des Halses', fever: 'Fieber' };
const de = (d: string | Date) => new Date(typeof d === 'string' ? d + 'T12:00' : d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });

/** Kurzbericht für Arzt oder Physio. Bleibt auf dem Gerät; zeigen oder als PDF drucken. */
export default function HealthReport() {
  const [weeks, setWeeks] = useState(6);
  const r = useLiveQuery(async () => healthReport(new Date(), weeks, { workouts: await db.workouts.toArray(), teamLoads: await db.teamLoads.toArray(), checkins: await db.checkins.toArray() }), [weeks]);
  if (!r) return null;
  return (
    <>
      <div className="card">
        <h2>Kurzbericht für Arzt oder Physio</h2>
        <div className="seg">{[2, 4, 6, 12].map((w) => <button key={w} className={w === weeks ? 'active' : ''} onClick={() => setWeeks(w)}>{w} Wo.</button>)}</div>
        <p className="small muted">Zeitraum {de(r.from)} bis heute, {r.checkins} Check-ins. Nur deine eigenen Angaben, keine Diagnose. Zum Weitergeben: Bildschirm zeigen oder drucken (Teilen → Drucken → als PDF sichern).</p>
        <button className="btn" onClick={() => window.print()}>Drucken / PDF</button>
      </div>
      <div className="card">
        <h2>Krankheitszeichen ({r.ill.length} Tage)</h2>
        {r.ill.length ? <ul className="list small">{r.ill.map((c) => <li key={c.date}><span>{de(c.date)}</span><span className="muted">{ILL[c.illness] ?? c.illness}{c.restingHr ? ` · Ruhepuls ${c.restingHr}` : ''}</span></li>)}</ul> : <p className="small muted">Keine.</p>}
      </div>
      <div className="card">
        <h2>Beschwerden ({r.pain.length} Tage)</h2>
        {r.pain.length ? <ul className="list small">{r.pain.map((c) => <li key={c.date}><span>{de(c.date)}</span><span className="muted">{c.complaints.map((k) => COMPLAINT_LABEL[k]).join(', ')}{c.pain ? ` · Schmerz ${c.pain}/10` : ''}</span></li>)}</ul> : <p className="small muted">Keine.</p>}
      </div>
      <div className="card">
        <h2>Trainingsumfang pro Woche</h2>
        <ul className="list small">{r.byWeek.map((w) => <li key={w.start.toISOString()}><span>ab {de(w.start)}</span><span className="muted">Verein {w.team}× ({w.teamMin} Min) · zusätzlich {w.extra}× ({w.extraMin} Min)</span></li>)}</ul>
        <p className="small muted" style={{ marginBottom: 0 }}>Vereinstermine nur, wenn du sie nach dem Training bewertet hast.</p>
      </div>
    </>
  );
}
