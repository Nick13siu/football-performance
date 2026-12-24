import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { DEFAULT_CAPACITY, dayKey } from '../engine/weekPlan';
import { BUDGET_KINDS, PHASES, resolvePhase, type Budget } from '../engine/phase';
import { effectiveBudget, holidayActive, modeOf, setPrefs, useTrainingPrefs, type TrainingPrefs } from './useTrainingPrefs';
import { isVacationActive } from './useVacation';
import { loadEvents } from './loadEvents';
import { loadVacation } from './useVacation';
import type { EventType } from '../db/types';

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WD_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Planung einstellen – von der Wochenseite in die Einstellungen verschoben (Nick, 24.12.). */
export default function PlannerSettingsCard() {
  const prefs = useTrainingPrefs();
  const d = useLiveQuery(async () => {
    const [events, overrides, vac] = await Promise.all([loadEvents(), db.eventOverrides.toArray(), loadVacation()]);
    const ov = new Map<number, EventType>();
    overrides.forEach((o) => o.typeOverride && ov.set(o.eventId, o.typeOverride));
    return { events, ov, vac };
  }, []);
  if (!prefs || !d) return null;
  const now = new Date();
  const ph = resolvePhase(prefs.phase, d.events, now, d.ov, isVacationActive(d.vac));
  return <PlannerSettings prefs={prefs} budget={effectiveBudget(prefs, ph.phase)} head={<>
    <p className="small" style={{ margin: '8px 0 0' }}>Phase: <b>{PHASES[ph.phase].name}</b>{ph.auto ? ' (automatisch)' : ''} · Modus: <b>{modeOf(prefs, ph.phase, now) === 'season' ? 'Saison' : 'Ferien'}</b> · <Link to="/progress" style={{ textDecoration: 'underline' }}>Phase und Ziele</Link></p>
    <HolidaySwitch prefs={prefs} now={now} phaseSeason={ph.phase === 'season'} />
  </>} />;
}

/** Schalter „Ferien / spielfreie Woche“ (Nick, 23.12.): intensive Reize erlaubt, bis einschließlich Datum. */
function HolidaySwitch({ prefs, now, phaseSeason }: { prefs: TrainingPrefs; now: Date; phaseSeason: boolean }) {
  if (!phaseSeason) return null;
  const on = holidayActive(prefs, now);
  const sunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((7 - now.getDay()) % 7));
  return (
    <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
      <label className="row" style={{ gap: 8, color: 'var(--text)' }}><input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={on} onChange={(e) => setPrefs({ holidayUntil: e.target.checked ? dayKey(sunday) : undefined })} />Ferien / spielfreie Woche</label>
      {on && <label className="row small" style={{ gap: 6 }}>bis <input type="date" aria-label="Ferien bis" style={{ width: 'auto', padding: '6px 8px' }} value={prefs.holidayUntil} min={dayKey(now)} onChange={(e) => setPrefs({ holidayUntil: e.target.value || undefined })} /></label>}
    </div>
  );
}

function PlannerSettings({ prefs, budget, head }: { prefs: TrainingPrefs; budget: Budget; head: React.ReactNode }) {
  const cap = prefs.capacity ?? DEFAULT_CAPACITY;
  const setBudget = (k: keyof Budget, v: number) => setPrefs({ budget: { ...budget, [k]: Math.max(0, Math.min(4, v)) } });
  const setMin = (wd: number, v: string) => {
    const arr = [...(prefs.dayMinutes ?? [null, null, null, null, null, null, null])];
    arr[wd] = v === '' ? null : Math.max(0, Math.min(240, Number(v) || 0));
    setPrefs({ dayMinutes: arr.every((x) => x == null) ? undefined : arr });
  };
  const setCap = (k: keyof typeof cap, v: string) => setPrefs({ capacity: { ...cap, [k]: Math.max(0, Math.min(40, Number(v) || 0)) } });
  return (
    <details className="card" id="planner-settings">
      <summary style={{ fontWeight: 700, cursor: 'pointer' }}>Planung einstellen</summary>
      {head}
      <h3 style={{ marginBottom: 4 }}>Speed vor dem Vereinstraining</h3>
      <label className="row" style={{ gap: 8, color: 'var(--text)' }}><input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={!!prefs.speedBeforeClub} onChange={(e) => setPrefs({ speedBeforeClub: e.target.checked || undefined })} />Speed darf direkt vor dem Vereinstraining liegen</label>
      
      <h3 style={{ marginBottom: 4 }}>Wochenbudget</h3>
      <ul className="list">{BUDGET_KINDS.map((k) => (
        <li key={k.id}><span className="small">{k.name}</span>
          <span className="row" style={{ gap: 6 }}>
            <button className="check" aria-label={`${k.name} weniger`} onClick={() => setBudget(k.id, budget[k.id] - 1)}>−</button>
            <b style={{ minWidth: 18, textAlign: 'center' }}>{budget[k.id]}</b>
            <button className="check" aria-label={`${k.name} mehr`} onClick={() => setBudget(k.id, budget[k.id] + 1)}>+</button>
          </span></li>
      ))}</ul>
      {prefs.budget && <button className="btn block" style={{ marginTop: 8 }} onClick={() => setPrefs({ budget: undefined })}>Zurück zur Voreinstellung der Phase</button>}
      {holidayActive(prefs) && <p className="small muted" style={{ marginBottom: 0 }}>Ferien-Schalter an: Ferien-Budget gilt.</p>}

      <h3 style={{ marginBottom: 4 }}>Zeit pro Wochentag</h3>
      
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>{WD_ORDER.map((wd) => (
        <div key={wd}><label className="small" style={{ textAlign: 'center', display: 'block' }}>{WD[wd]}</label>
          <input aria-label={`Minuten ${WD[wd]}`} type="number" inputMode="numeric" min={0} max={240} placeholder="–" style={{ padding: '10px 4px', textAlign: 'center' }} value={prefs.dayMinutes?.[wd] ?? ''} onChange={(e) => setMin(wd, e.target.value)} /></div>
      ))}</div>

      <h3 style={{ marginBottom: 4 }}>Kapazitätsgrenze</h3>
      
      <div className="grid2">
        <div><label>Grenze</label><input type="number" inputMode="numeric" value={cap.limit} onChange={(e) => setCap('limit', e.target.value)} /></div>
        <div><label>Spiel</label><input type="number" inputMode="numeric" value={cap.match} onChange={(e) => setCap('match', e.target.value)} /></div>
        <div><label>Training leicht</label><input type="number" inputMode="numeric" value={cap.light} onChange={(e) => setCap('light', e.target.value)} /></div>
        <div><label>Training normal</label><input type="number" inputMode="numeric" value={cap.normal} onChange={(e) => setCap('normal', e.target.value)} /></div>
        <div><label>Training hart</label><input type="number" inputMode="numeric" value={cap.hard} onChange={(e) => setCap('hard', e.target.value)} /></div>
      </div>
      {prefs.capacity && <button className="btn block" style={{ marginTop: 8 }} onClick={() => setPrefs({ capacity: undefined })}>Standardwerte (12 · 1/2/3 · Spiel 4)</button>}
    </details>
  );
}
