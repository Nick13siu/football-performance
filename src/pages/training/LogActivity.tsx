import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { logManual } from '../../db/workouts';
import { parseActivityFile } from '../../engine/activityFile';
import type { Load } from '../../db/types';
import { appKindOf, type GarminActivity } from '../../garmin/extract';
import { loadImported, markImported, openActivities, useGarmin } from '../../garmin/sync';

const OTHER = '__other';
const LEG: { v: Load; l: string }[] = [{ v: 'none', l: 'keine' }, { v: 'low', l: 'leicht' }, { v: 'medium', l: 'mittel' }, { v: 'high', l: 'stark' }];
const local = (d: Date) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };

export default function LogActivity() {
  const nav = useNavigate();
  const [q] = useSearchParams();
  const options = useLiveQuery(async () => (await db.exercises.toArray()).filter((e) => e.unit === 'run' || e.id === 'peloton_recovery'));
  const start = new Date();
  if (q.get('y')) { start.setDate(start.getDate() - 1); start.setHours(17, 0, 0, 0); }
  const [f, setF] = useState({ exerciseId: q.get('y') ? OTHER : 'fpro_technique', date: local(start), minutes: 30, km: '', rpe: 5, notes: '', title: '', legLoad: 'medium' as Load, impact: 'low' as 'none' | 'low' | 'high' });
  const [fileMsg, setFileMsg] = useState('');
  const [garminId, setGarminId] = useState<string | null>(null);
  const garmin = useGarmin();
  const imported = useLiveQuery(loadImported, []);
  if (!options || !imported) return null;
  const open = openActivities(garmin, imported);
  const takeGarmin = (a: GarminActivity) => {
    const k = appKindOf(a.type);
    const hr = a.avgHr ? `Ø-Puls ${a.avgHr}${a.maxHr ? `, max ${a.maxHr}` : ''}` : '';
    const base = { date: a.start.slice(0, 16), minutes: a.minutes, km: a.km ? String(a.km) : '', notes: ['Garmin', hr].filter(Boolean).join(' · ') };
    if (k.kind === 'run') setF((x) => ({ ...x, ...base, exerciseId: runEx?.id ?? x.exerciseId }));
    else setF((x) => ({ ...x, ...base, exerciseId: OTHER, title: a.name, legLoad: k.kind === 'football' ? 'high' : k.kind === 'ride' ? 'medium' : x.legLoad, impact: k.kind === 'football' ? 'high' : k.kind === 'ride' ? 'none' : x.impact }));
    setGarminId(a.id);
    setFileMsg(`Von Garmin übernommen: ${a.name}, ${a.minutes} Min${a.km ? `, ${String(a.km).replace('.', ',')} km` : ''}. Art und Anstrengung bitte prüfen.`);
  };
  const other = f.exerciseId === OTHER;
  const ex = options.find((e) => e.id === f.exerciseId);
  const runEx = options.find((e) => e.id === 'easy_run') ?? options.find((e) => e.unit === 'run');
  return (
    <>
    {open.length > 0 && (
      <div className="card" id="garmin">
        <h2>Neu von Garmin ({open.length})</h2>
        <p className="small muted" style={{ marginTop: 0 }}>Übernehmen füllt das Formular unten aus. Vereinstraining und Spiele stehen schon im Kalender, die bitte ignorieren, sonst zählen sie doppelt.</p>
        <ul className="list">{open.map((a) => (
          <li key={a.id}>
            <span className="small" style={{ flex: 1 }}><b>{a.name}</b><br /><span className="muted">{new Date(a.start).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · {a.minutes} Min{a.km ? ` · ${String(a.km).replace('.', ',')} km` : ''}{a.avgHr ? ` · Ø ${a.avgHr}` : ''}</span></span>
            <button className="btn" style={{ minHeight: 36 }} onClick={() => takeGarmin(a)}>Übernehmen</button>
            <button className="linkbtn small" onClick={() => markImported(a.id)}>Ignorieren</button>
          </li>
        ))}</ul>
      </div>
    )}
    <div className="card">
      <h2>Einheit nachtragen</h2>
      <p className="small muted" style={{ marginTop: 0 }}>Alles, was deine Beine belastet, zählt für die 48-Stunden-Regel: auch Kicken mit Freunden, Schulsport oder ein Volkslauf. FPRO hat keine nachweisbare Schnittstelle, deshalb hier eintragen.</p>
      <label className="btn block" style={{ margin: '0 0 6px', color: 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        Lauf aus Datei (TCX/GPX)
        <input type="file" accept=".tcx,.gpx,application/gpx+xml,application/xml,text/xml" style={{ display: 'none' }} onChange={async (e) => {
          const file = e.target.files?.[0]; e.target.value = '';
          if (!file) return;
          try {
            const a = parseActivityFile(await file.text());
            setF((x) => ({ ...x, exerciseId: runEx?.id ?? x.exerciseId, date: local(new Date(a.start)), minutes: a.minutes, km: a.km ? String(a.km) : '', notes: [x.notes, a.avgHr ? `Ø-Puls ${a.avgHr}${a.maxHr ? `, max ${a.maxHr}` : ''}` : ''].filter(Boolean).join(' · ') }));
            setFileMsg(`Übernommen: ${a.minutes} Min${a.km ? `, ${String(a.km).replace('.', ',')} km` : ''}${a.avgHr ? `, Ø-Puls ${a.avgHr}` : ''}. Art und Anstrengung bitte prüfen.`);
          } catch (err) { setFileMsg((err as Error).message); }
        }} />
      </label>
      <p className="small muted" style={{ margin: 0 }}>Garmin automatisch: <Link to="/settings?focus=garmin" style={{ textDecoration: 'underline' }}>Einstellungen → Garmin Connect</Link>. Ohne Schnittstelle: in Garmin Connect (Browser) Aktivität öffnen → Zahnrad → „Als TCX exportieren“.</p>
      {fileMsg && <div className="notice small" style={{ marginTop: 8 }}>{fileMsg}</div>}
      <label>Art</label>
      <select value={f.exerciseId} onChange={(e) => setF({ ...f, exerciseId: e.target.value })}>
        {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        <option value={OTHER}>Sonstiger Sport (Kicken, Schulsport, Volkslauf …)</option>
      </select>
      {other && <>
        <label>Was?</label><input value={f.title} placeholder="z. B. Schulsport Basketball" onChange={(e) => setF({ ...f, title: e.target.value })} />
        <label>Beinbelastung</label>
        <div className="chips">{LEG.map((x) => <button key={x.v} className={`chip ${f.legLoad === x.v ? 'on' : ''}`} onClick={() => setF({ ...f, legLoad: x.v })}>{x.l}</button>)}</div>
        <label>Sprünge, Sprints, Richtungswechsel</label>
        <div className="chips">{([['none', 'kaum'], ['low', 'einige'], ['high', 'viele']] as const).map(([v, l]) => <button key={v} className={`chip ${f.impact === v ? 'on' : ''}`} onClick={() => setF({ ...f, impact: v })}>{l}</button>)}</div>
      </>}
      <label>Datum und Uhrzeit</label><input type="datetime-local" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
      <div className="grid2">
        <div><label>Dauer (Min)</label><input type="number" inputMode="numeric" value={f.minutes} onChange={(e) => setF({ ...f, minutes: Number(e.target.value) })} /></div>
        <div><label>Distanz (km, optional)</label><input type="number" inputMode="decimal" step="0.1" value={f.km} onChange={(e) => setF({ ...f, km: e.target.value })} /></div>
      </div>
      <label>Anstrengung (RPE 1–10)</label>
      <div className="chips">{Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <button key={n} className={`chip ${f.rpe === n ? 'on' : ''}`} onClick={() => setF({ ...f, rpe: n })}>{n}</button>)}</div>
      <label>Notizen</label><textarea rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      <button className="btn primary block" style={{ marginTop: 12 }} disabled={(!ex && !other) || f.minutes <= 0 || (other && !f.title.trim())} onClick={async () => {
        if (other) {
          const s = new Date(f.date), e = new Date(s.getTime() + f.minutes * 60000);
          await db.workouts.add({ title: f.title.trim(), startedAt: s.toISOString(), finishedAt: e.toISOString(), durationMin: f.minutes, rpe: f.rpe, notes: f.notes || undefined, legLoad: f.legLoad, impact: f.impact });
        } else await logManual({ exercise: ex!, date: f.date, minutes: f.minutes, km: f.km ? Number(f.km) : undefined, rpe: f.rpe, notes: f.notes || undefined });
        if (garminId) await markImported(garminId);
        nav('/training/history');
      }}>Speichern</button>
    </div>
    </>
  );
}
