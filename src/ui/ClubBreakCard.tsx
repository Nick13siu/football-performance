import { useState } from 'react';
import { useClubBreaks, saveClubBreaks, FIXED_BREAKS } from './loadEvents';
import type { ClubBreak } from '../engine/clubBreak';

const de = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });

/** Vereinspause: Vereinstrainings (optional Spiele) in einem Zeitraum ignorieren, ohne SpielerPlus zu ändern. */
export default function ClubBreakCard() {
  const breaks = useClubBreaks();
  const [f, setF] = useState<ClubBreak>({ from: '', to: '', label: 'Winterpause', matchesToo: false });
  if (!breaks) return null;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="card">
      <h2>Vereinspause</h2>
      <p className="small" style={{ marginTop: 0 }}>Stehen in SpielerPlus Trainings, die nicht stattfinden (z. B. in der Winterpause)? Trag den Zeitraum hier ein. Die App ignoriert dann die Vereinstrainings in dieser Zeit: keine Spieltags-Regeln, keine „Wie hart war es?“-Frage, die Phase springt auf Pause. In SpielerPlus ändert sich nichts.</p>
      {FIXED_BREAKS.length > 0 && <ul className="list small">{FIXED_BREAKS.map((b, i) => (
        <li key={`f${i}`}><span><b>{b.label}</b>{b.to < today ? <span className="muted"> (vorbei)</span> : null}<br /><span className="muted">{de(b.from)} – {de(b.to)}{b.matchesToo ? ' · auch Spiele' : ' · nur Trainings'} · fest hinterlegt, gilt auch für Push</span></span></li>
      ))}</ul>}
      {breaks.length > 0 && <ul className="list small">{breaks.map((b, i) => (
        <li key={i}><span><b>{b.label}</b>{b.to < today ? <span className="muted"> (vorbei)</span> : null}<br /><span className="muted">{de(b.from)} – {de(b.to)}{b.matchesToo ? ' · auch Spiele' : ' · nur Trainings'}</span></span>
          <button className="btn" style={{ minHeight: 36 }} onClick={() => saveClubBreaks(breaks.filter((_, j) => j !== i))}>Entfernen</button></li>
      ))}</ul>}
      <label>Name</label>
      <input value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} />
      <div className="grid2">
        <div><label>Von</label><input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></div>
        <div><label>Bis</label><input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></div>
      </div>
      <label className="row" style={{ gap: 8, color: 'var(--text)' }}><input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={!!f.matchesToo} onChange={(e) => setF({ ...f, matchesToo: e.target.checked })} />Auch Spiele in diesem Zeitraum ignorieren</label>
      <button className="btn primary block" disabled={!f.from || !f.to || f.to < f.from} onClick={async () => { await saveClubBreaks([...breaks, { ...f, label: f.label.trim() || 'Vereinspause' }]); setF({ from: '', to: '', label: 'Winterpause', matchesToo: false }); }}>Pause speichern</button>
    </div>
  );
}
