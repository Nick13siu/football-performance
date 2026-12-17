import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { logManual } from '../../db/workouts';

export default function LogActivity() {
  const nav = useNavigate();
  const options = useLiveQuery(async () => (await db.exercises.toArray()).filter((e) => e.unit === 'run' || e.id === 'peloton_recovery'));
  const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  const [f, setF] = useState({ exerciseId: 'fpro_technique', date: now.toISOString().slice(0, 16), minutes: 30, km: '', rpe: 5, notes: '' });
  if (!options) return null;
  const ex = options.find((e) => e.id === f.exerciseId);
  return (
    <div className="card">
      <h2>Einheit nachtragen</h2>
      <p className="small muted">FPRO hat keine öffentliche Schnittstelle, die ich nachweisen konnte. Trag Technik-Sessions deshalb hier ein, damit die Belastung in der Planung zählt.</p>
      <label>Art</label>
      <select value={f.exerciseId} onChange={(e) => setF({ ...f, exerciseId: e.target.value })}>{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
      <label>Datum und Uhrzeit</label><input type="datetime-local" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
      <div className="grid2">
        <div><label>Dauer (Min)</label><input type="number" inputMode="numeric" value={f.minutes} onChange={(e) => setF({ ...f, minutes: Number(e.target.value) })} /></div>
        <div><label>Distanz (km, optional)</label><input type="number" inputMode="decimal" step="0.1" value={f.km} onChange={(e) => setF({ ...f, km: e.target.value })} /></div>
      </div>
      <label>Anstrengung (RPE 1–10)</label>
      <div className="chips">{Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <button key={n} className={`chip ${f.rpe === n ? 'on' : ''}`} onClick={() => setF({ ...f, rpe: n })}>{n}</button>)}</div>
      <label>Notizen</label><textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      <button className="btn primary block" style={{ marginTop: 12 }} disabled={!ex || f.minutes <= 0} onClick={async () => {
        await logManual({ exercise: ex!, date: f.date, minutes: f.minutes, km: f.km ? Number(f.km) : undefined, rpe: f.rpe, notes: f.notes || undefined });
        nav('/training/history');
      }}>Speichern</button>
    </div>
  );
}
