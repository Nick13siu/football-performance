import { useClock } from './useClock';
import { loadEvents } from './loadEvents';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { CalendarEvent, EventType } from '../db/types';
import { effectiveType } from '../engine/dayContext';
import { MINUTE_OPTIONS, unratedTeamEvents } from '../engine/load';
import { loadVacation } from './useVacation';

const dkey = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

function Rate({ e, type }: { e: CalendarEvent; type: EventType }) {
  const [min, setMin] = useState<number | undefined>();
  const [rpe, setRpe] = useState<number | undefined>();
  const isMatch = type === 'match';
  const save = (minutes: number, r: number) => db.teamLoads.put({ eventId: e.id!, date: dkey(e.start), kind: isMatch ? 'match' : 'club_training', minutes, rpe: r, savedAt: new Date().toISOString() });
  const when = new Date(e.start).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
  return (
    <div style={{ marginTop: 10 }}>
      <b className="small">{isMatch ? 'Spiel' : 'Vereinstraining'} {when}{e.title ? ` · ${e.title}` : ''}</b>
      <div className="small muted" style={{ margin: '6px 0 4px' }}>{isMatch ? 'Gespielte Minuten' : 'Minuten aktiv dabei'}</div>
      <div className="chips">{MINUTE_OPTIONS.map((o) => <button key={o.label} className={`chip ${min === o.minutes ? 'on' : ''}`} onClick={() => { setMin(o.minutes); if (o.minutes === 0) save(0, 1); }}>{o.label}</button>)}</div>
      {min != null && min > 0 && (<>
        <div className="small muted" style={{ margin: '6px 0 4px' }}>Wie anstrengend? (1 sehr leicht … 10 maximal)</div>
        <div className="chips">{Array.from({ length: 10 }, (_, i) => i + 1).map((n) => <button key={n} className={`chip ${rpe === n ? 'on' : ''}`} onClick={() => { setRpe(n); save(min, n); }}>{n}</button>)}</div>
      </>)}
    </div>
  );
}

/** 10-Sekunden-Abfrage nach Vereinstraining oder Spiel (Session-RPE, Foster 2001). */
export default function TeamLoadPrompt() {
  const clock = useClock();
  const data = useLiveQuery(async () => {
    const [events, overrides, loads, vac] = await Promise.all([loadEvents(), db.eventOverrides.toArray(), db.teamLoads.toArray(), loadVacation()]);
    const ov = new Map<number, EventType>(); overrides.forEach((o) => o.typeOverride && ov.set(o.eventId, o.typeOverride));
    return { open: unratedTeamEvents(events, loads, new Date(), ov, vac).slice(0, 3), ov };
  }, [clock]);
  if (!data || data.open.length === 0) return null;
  return (
    <div className="card" id="team" style={{ borderColor: 'var(--accent)' }}>
      <h2>Wie hart war es?</h2>

      {data.open.map((e) => <Rate key={e.id} e={e} type={effectiveType(e, data.ov)} />)}
      <details className="small muted" style={{ marginTop: 8 }}><summary>Warum?</summary>Minuten × Anstrengung ergibt deine echte Belastung (Session-RPE, Foster 2001). Verlauf unter <Link to="/training/history" style={{ textDecoration: 'underline' }}>Training → Verlauf</Link>.</details>
    </div>
  );
}
