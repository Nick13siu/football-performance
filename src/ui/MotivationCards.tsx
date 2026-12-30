import { useClock } from './useClock';
import { useComputedWeek } from './useWeekPlan';
import { planGoal } from '../engine/weekPlan';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { loadPrefs, weeklyTarget } from './useTrainingPrefs';
import { isVacationActive, loadVacation } from './useVacation';
import { loadEvents } from './loadEvents';
import type { EventType } from '../db/types';
import { budgetTotal, resolvePhase } from '../engine/phase';
import { activeChoice, type WeekChoice } from './useWeekPlan';
import { loadTasks } from './useFeed';
import { NUDGES, quickOptions, weekProgress } from '../engine/motivation';
import { pickLabel, quickVideos } from './PlaylistPicks';
import { dateKey } from '../engine/readiness';
import type { LoadContext } from '../engine/rules';
import type { DayContext } from '../engine/dayContext';
import { fmtTime } from './format';
import { VerdictPill } from './bits';

/** Was noch zu tun ist (dieselbe Liste wie in der Glocke). */
export function OpenEntriesCard() {
  const clock = useClock();
  const list = useLiveQuery(() => loadTasks(), [clock]);
  if (!list || list.length === 0) return null;
  return (
    <div className="card">
      <h2>Noch zu erledigen <span className="small muted">{list.length}</span></h2>
      <ul className="list">{list.slice(0, 4).map((e) => (
        <li key={e.id}><Link to={e.to} className="small" style={{ flex: 1, display: 'flex', justifyContent: 'space-between', gap: 10 }}><span>{e.text}</span><span style={{ textDecoration: 'underline', whiteSpace: 'nowrap', color: 'var(--accent)' }}>{e.label} ›</span></Link></li>
      ))}</ul>
      {list.length > 4 && <Link to="/inbox" className="small" style={{ textDecoration: 'underline' }}>Alle {list.length} in der Glocke</Link>}
    </div>
  );
}

async function goalProgress() {
  const [workouts, prefs, vac, events, overrides, wc] = await Promise.all([db.workouts.toArray(), loadPrefs(), loadVacation(), loadEvents(), db.eventOverrides.toArray(), db.settings.get('weekChoice')]);
  const ov = new Map<number, EventType>();
  overrides.forEach((o) => o.typeOverride && ov.set(o.eventId, o.typeOverride));
  const choice = activeChoice(wc?.value as WeekChoice | undefined, dateKey(new Date()));
  const target = choice ? budgetTotal(choice.budget) : weeklyTarget(prefs, resolvePhase(prefs.phase, events, new Date(), ov, isVacationActive(vac)).phase);
  const vacWeek = (m: Date) => { if (!vac) return false; const e = new Date(m); e.setDate(m.getDate() + 6); return vac.from <= dateKey(e) && dateKey(m) <= vac.to; };
  return weekProgress(workouts, target, new Date(), vacWeek);
}

const shortDay = (iso: string) => `${new Date(iso).toLocaleDateString('de-DE', { weekday: 'short' })} ${fmtTime(iso)}`;

/** Eine Zeile im Cockpit: Wochenziel und nächster Termin. Tippen führt zur Woche. */
export function WeekLine({ ctx }: { ctx: DayContext }) {
  const clock = useClock();
  const p = useLiveQuery(goalProgress, [clock]);
  const cw = useComputedWeek();
  if (!p || !cw) return null;
  // Gleiche Zahl wie das Wochenziel auf der Wochenseite: erledigt + eingeplant (Nick, 24.12.).
  const g = planGoal(cw.weeks[0]);
  const next = [ctx.nextTraining, ctx.nextMatch].filter(Boolean).sort((a, b) => a!.start.localeCompare(b!.start))[0];
  return (
    <Link to="/training/week?focus=goal" className="weekline">
      Woche <b>{g.done}/{g.target}{g.target > 0 && g.done >= g.target ? ' ✓' : ''}</b>{p.streak > 0 ? ` · Serie ${p.streak}` : ''}
      {next && <> · {next === ctx.nextMatch ? 'Spiel' : 'Training'} <b>{shortDay(next.start)}</b></>} ›
    </Link>
  );
}

/** Wochenziel, Serie und Einheiten nach Zeitbudget. */
export function MotivationCard({ ctx, planOk }: { ctx: LoadContext; planOk?: (id: string) => boolean }) {
  const [budget, setBudget] = useState<number | null>(null);
  const d = useLiveQuery(async () => {
    const [workouts, prefs, vac, plans, events, overrides, wc] = await Promise.all([db.workouts.toArray(), loadPrefs(), loadVacation(), db.plans.toArray(), loadEvents(), db.eventOverrides.toArray(), db.settings.get('weekChoice')]);
    const ov = new Map<number, EventType>();
    overrides.forEach((o) => o.typeOverride && ov.set(o.eventId, o.typeOverride));
    const choice = activeChoice(wc?.value as WeekChoice | undefined, dateKey(new Date()));
    const target = choice ? budgetTotal(choice.budget) : weeklyTarget(prefs, resolvePhase(prefs.phase, events, new Date(), ov, isVacationActive(vac)).phase);
    const vacWeek = (m: Date) => { if (!vac) return false; const e = new Date(m); e.setDate(m.getDate() + 6); return vac.from <= dateKey(e) && dateKey(m) <= vac.to; };
    return { p: weekProgress(workouts, target, new Date(), vacWeek), plans };
  }, []);
  if (!d) return null;
  const { p } = d;
  const pct = Math.min(1, p.done / Math.max(1, p.target));
  const nudge = NUDGES[new Date().getDate() % NUDGES.length];
  const options = budget ? quickOptions(d.plans, ctx, budget, planOk) : [];
  return (
    <div className="card" id="goal">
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
      {budget && (() => {
        const vids = quickVideos(budget).slice(0, 3);
        return vids.length > 0 && <>
          <div className="small muted" style={{ marginTop: 8 }}>Oder ein Video aus deiner Playlist zum Mitmachen:</div>
          <ul className="list">{vids.map((v) => <li key={v.n}><Link to={`/training/videos?focus=pick-${v.n}`} className="small" style={{ flex: 1 }}><b>{pickLabel(v)}</b><br /><span className="muted">{v.category}</span></Link></li>)}</ul>
        </>;
      })()}
      {p.done < p.target && <p className="small" style={{ marginBottom: 0 }}>Keine Lust? <Link to="/training/videos?focus=pick-7" style={{ textDecoration: 'underline' }}>„Niemand rettet dich“ ansehen</Link> oder mit <Link to="/training/videos?focus=pick-11" style={{ textDecoration: 'underline' }}>5 Min Mobility</Link> anfangen.</p>}
      
    </div>
  );
}
