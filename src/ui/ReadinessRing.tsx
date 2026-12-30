import { useClock } from './useClock';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { hoursSinceHardLegs } from '../engine/briefing';
import { effectiveType } from '../engine/dayContext';
import { calculateReadiness, type MatchReadiness, type ReadyState } from '../engine/matchReadiness';
import type { Light, MuscleId } from '../engine/muscleLoad';
import { restingHrDelta } from '../engine/readiness';
import { loadEvents } from './loadEvents';
import { loadReadiness } from './readinessData';
import { useLoadContext } from './useTraining';
import type { EventType, Expected } from '../db/types';

const COLOR: Record<ReadyState, string> = { ready: 'var(--ok)', moderate: 'var(--warn)', rest: 'var(--danger)', pause: 'var(--danger)' };
const R = 26, C = 2 * Math.PI * R;

/** Daten für den Ring: dieselben Quellen wie Check-in-Ampel, Muskelfigur und Tageskarte (keine Doppelrechnung). */
function useMatchReadiness(muscles: Map<MuscleId, { light: Light }>): MatchReadiness | undefined {
  const clock = useClock();
  const lc = useLoadContext();
  const d = useLiveQuery(async () => {
    const now = new Date();
    const [rd, events, overrides, workouts, teamLoads] = await Promise.all([loadReadiness(now), loadEvents(), db.eventOverrides.toArray(), db.workouts.toArray(), db.teamLoads.toArray()]);
    const ov = new Map<number, EventType>(); const expected = new Map<number, Expected>();
    overrides.forEach((o) => { if (o.typeOverride) ov.set(o.eventId, o.typeOverride); if (o.expected) expected.set(o.eventId, o.expected); });
    const hr = rd.today ? restingHrDelta(rd.today, rd.previous) : null;
    const h = hoursSinceHardLegs(now, events, workouts, expected, (e) => effectiveType(e, ov));
    // Letzte Vereinseinheit oder letztes Spiel mit sRPE
    const ends = new Map(events.filter((e) => e.id != null).map((e) => [e.id!, new Date(e.end || e.start).getTime()]));
    const last = teamLoads.map((t) => ({ t, end: ends.get(t.eventId) ?? new Date(t.date + 'T20:00').getTime() })).filter((x) => x.end <= now.getTime()).sort((a, b) => b.end - a.end)[0];
    return { rd, hr, h, lastTeam: last ? { srpe: last.t.minutes * last.t.rpe, hoursAgo: Math.floor((now.getTime() - last.end) / 36e5) } : undefined };
  }, [clock]);
  if (!lc || !d) return undefined;
  return calculateReadiness({ readiness: d.rd.readiness, checkin: d.rd.today, hrDelta: d.hr?.delta ?? null, muscles, hoursSinceHardLegs: d.h, lastTeam: d.lastTeam, daysSinceMatch: lc.ctx.day.daysSinceMatch });
}

/** Match-Readiness-Ring (Nick, 24.12.): kompakt neben der Muskelfigur, Tippen öffnet die Aufschlüsselung. */
export default function ReadinessRing({ muscles }: { muscles: Map<MuscleId, { light: Light }> }) {
  const r = useMatchReadiness(muscles);
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(0);
  const target = r?.score ?? (r?.state === 'pause' ? 100 : 0);
  // Füllen nach dem ersten Zeichnen; bei „Bewegung reduzieren“ schaltet CSS die Animation ab.
  useEffect(() => { const t = requestAnimationFrame(() => setShown(target)); return () => cancelAnimationFrame(t); }, [target]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open]);
  if (!r) return null;
  const color = COLOR[r.state];
  return (
    <>
      <button className="rr" onClick={() => setOpen(true)} aria-label={`Match-Readiness: ${r.score ?? ''} ${r.label}${r.provisional ? ', vorläufig' : ''}. Details öffnen`}>
        <svg width="68" height="68" viewBox="0 0 68 68" aria-hidden="true">
          <circle cx="34" cy="34" r={R} fill="none" stroke="var(--surface-2)" strokeWidth="7" />
          <circle className="rr-fill" cx="34" cy="34" r={R} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - shown / 100)} transform="rotate(-90 34 34)" />
          <text x="34" y={r.score == null ? 39 : 38} textAnchor="middle" fontSize={r.score == null ? 14 : 19} fontWeight="800" fill="var(--text)">{r.score ?? '⏸'}</text>
        </svg>
        <span className="rr-word" style={{ color }}>{r.label}</span>
        {r.provisional && r.state !== 'pause' && <span className="rr-sub">vorläufig</span>}
      </button>
      {open && (
        <div className="sheet-back" onClick={() => setOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Match-Readiness" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grip" aria-hidden="true" />
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
              <h2 style={{ margin: 0 }}>Match-Readiness</h2>
              <b style={{ color }}>{r.score != null ? `${r.score} · ` : ''}{r.label}</b>
            </div>
            {r.provisional && r.state !== 'pause' && <div className="small muted" style={{ marginTop: 4 }}>Ohne Check-in · vorläufig</div>}
            {r.cap && <div className="small" style={{ marginTop: 6 }}>{r.cap}</div>}
            <ul className="rr-bars">{r.parts.map((p) => (
              <li key={p.id}>
                <div className="row" style={{ justifyContent: 'space-between' }}><span className="small">{p.label}</span><span className="small muted">{p.value}</span></div>
                <div className="rr-bar"><i style={{ width: `${p.score ?? 0}%`, background: p.score == null ? 'transparent' : p.score >= 75 ? 'var(--ok)' : p.score >= 45 ? 'var(--warn)' : 'var(--danger)' }} /></div>
              </li>
            ))}</ul>
            <p className="small muted" style={{ margin: '10px 0' }}>Eigener Richtwert (Planungsregel der App) – keine medizinische Messung.</p>
            {r.provisional && <Link className="btn primary block" to="/health?focus=checkin" onClick={() => setOpen(false)}>Check-in starten</Link>}
            <button className="btn block" style={{ marginTop: 8 }} onClick={() => setOpen(false)}>Schließen</button>
          </div>
        </div>
      )}
    </>
  );
}
