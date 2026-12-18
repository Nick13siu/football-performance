import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { EventType } from '../db/types';
import { loadEvents } from './loadEvents';
import { loadPrefs } from './useTrainingPrefs';
import { isVacationActive, loadVacation } from './useVacation';
import { unratedTeamEvents } from '../engine/load';
import { openEntries } from '../engine/openEntries';
import { NUDGES, quickOptions, weekProgress } from '../engine/motivation';
import { detectPhase } from '../engine/phase';
import { dateKey } from '../engine/readiness';
import type { LoadContext } from '../engine/rules';
import { VerdictPill } from './bits';

/** Was noch eingetragen werden muss. */
export function OpenEntriesCard() {
  const list = useLiveQuery(async () => {
    const now = new Date();
    const [events, loads, overrides, vac, profile, pace, tests, checkin] = await Promise.all([loadEvents(), db.teamLoads.toArray(), db.eventOverrides.toArray(), loadVacation(), db.profile.get('me'), db.settings.get('paceBase'), db.testResults.orderBy('date').reverse().first(), db.checkins.get(dateKey(now))]);
    const ov = new Map<number, EventType>();
    overrides.forEach((o) => o.typeOverride && ov.set(o.eventId, o.typeOverride));
    return openEntries({ now, checkinToday: !!checkin, unratedTeamEvents: unratedTeamEvents(events, loads, now, ov, vac).length, profile: profile ?? undefined, paceBase: !!pace?.value, lastTestDate: tests?.date, vacation: isVacationActive(vac), inBreak: detectPhase(events, now, ov).phase === 'break' });
  }, []);
  if (!list || list.length === 0) return null;
  return (
    <div className="card">
      <h2>Noch einzutragen <span className="small muted">{list.length}</span></h2>
      <ul className="list">{list.map((e) => (
        <li key={e.id}><span className="small" style={{ flex: 1 }}>{e.text}</span><Link className="small" style={{ textDecoration: 'underline', whiteSpace: 'nowrap' }} to={e.to}>{e.label}</Link></li>
      ))}</ul>
    </div>
  );
}

/** Wochenziel, Serie und Einheiten nach Zeitbudget. */
export function MotivationCard({ ctx, planOk }: { ctx: LoadContext; planOk?: (id: string) => boolean }) {
  const [budget, setBudget] = useState<number | null>(null);
  const d = useLiveQuery(async () => {
    const [workouts, prefs, vac, plans] = await Promise.all([db.workouts.toArray(), loadPrefs(), loadVacation(), db.plans.toArray()]);
    const vacWeek = (m: Date) => { if (!vac) return false; const e = new Date(m); e.setDate(m.getDate() + 6); return vac.from <= dateKey(e) && dateKey(m) <= vac.to; };
    return { p: weekProgress(workouts, prefs.extraPerWeek, new Date(), vacWeek), plans };
  }, []);
  if (!d) return null;
  const { p } = d;
  const pct = Math.min(1, p.done / Math.max(1, p.target));
  const nudge = NUDGES[new Date().getDate() % NUDGES.length];
  const options = budget ? quickOptions(d.plans, ctx, budget, planOk) : [];
  return (
    <div className="card">
      <h2>Dein Wochenziel</h2>
      <div className="row" style={{ gap: 14, alignItems: 'center' }}>
        <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="27" fill="none" stroke="var(--surface-2)" strokeWidth="8" />
          <circle cx="32" cy="32" r="27" fill="none" stroke="var(--accent)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${pct * 169.6} 169.6`} transform="rotate(-90 32 32)" />
          <text x="32" y="37" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--text)">{p.done}/{p.target}</text>
        </svg>
        <div className="small" style={{ flex: 1 }}>
          <b>{p.done >= p.target ? 'Ziel geschafft!' : `Noch ${p.target - p.done} Zusatzeinheit${p.target - p.done === 1 ? '' : 'en'} diese Woche`}</b><br />
          <span className="muted">{p.streak > 0 ? `${p.streak} Woche${p.streak === 1 ? '' : 'n'} in Folge geschafft. ` : ''}{p.minutes > 0 ? `${p.minutes} Min diese Woche.` : nudge}</span>
        </div>
      </div>
      <label style={{ marginTop: 10 }}>Wie viel Zeit hast du heute?</label>
      <div className="seg">{[10, 15, 25, 45].map((m) => <button key={m} className={budget === m ? 'active' : ''} onClick={() => setBudget(budget === m ? null : m)}>{m === 45 ? '45+' : m} Min</button>)}</div>
      {budget && (options.length
        ? <ul className="list" style={{ marginTop: 8 }}>{options.map((o) => (
            <li key={o.plan.id}><Link to={`/training/plan/${o.plan.id}`} className="small" style={{ flex: 1 }}><b>{o.plan.name}</b><br /><span className="muted">ca. {o.plan.durationMin} Min</span></Link>{o.verdict !== 'ok' && <VerdictPill v={o.verdict} />}</li>
          ))}</ul>
        : <p className="small muted">Heute passt in dieses Zeitfenster nichts. Dann lieber 10 Min Mobility.</p>)}
      <p className="small muted" style={{ marginBottom: 0 }}>Ziel pro Woche unter Einstellungen → Training. Wochenziel und Serie sind Planungsregeln der App.</p>
    </div>
  );
}
