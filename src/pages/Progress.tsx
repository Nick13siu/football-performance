import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { EventType } from '../db/types';
import testsContent from '../../content/tests.json';
import { PHASES, resolvePhase, type PhaseSetting } from '../engine/phase';
import { equivalentTime, fmtPace, fmtTime, parseTime, vdot } from '../engine/pace';
import { dateKey } from '../engine/readiness';
import { setPrefs, useTrainingPrefs } from '../ui/useTrainingPrefs';
import { setPaceBase, usePace } from '../ui/usePace';
import LineChart from '../ui/LineChart';

type TestDef = (typeof testsContent.items)[number];
interface RunGoal { distance: 'k5' | 'k10' | 'hm' | 'm'; time: string; date?: string }
const DIST: Record<RunGoal['distance'], { name: string; meters: number; plan?: string; weeks?: number }> = {
  k5: { name: '5 km', meters: 5000 }, k10: { name: '10 km', meters: 10000 },
  hm: { name: 'Halbmarathon', meters: 21097.5, plan: 'hm12', weeks: 12 }, m: { name: 'Marathon', meters: 42195, plan: 'm16', weeks: 16 },
};

const num = (v: number, d: number) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
function fmtTest(t: TestDef, v: number) {
  if (t.unit === 'Zeit') return fmtTime(v);
  return `${num(v, t.decimals)} ${t.unit}`;
}

function PhaseCard() {
  const prefs = useTrainingPrefs();
  const data = useLiveQuery(async () => {
    const [events, overrides] = await Promise.all([db.events.toArray(), db.eventOverrides.toArray()]);
    const ov = new Map<number, EventType>(); overrides.forEach((o) => o.typeOverride && ov.set(o.eventId, o.typeOverride));
    return { events, ov };
  }, []);
  if (!prefs || !data) return null;
  const r = resolvePhase(prefs.phase, data.events, new Date(), data.ov);
  const ph = PHASES[r.phase];
  const applied = prefs.extraPerWeek === ph.extraPerWeek && prefs.runsPerWeek === ph.runsPerWeek;
  return (
    <div className="card">
      <h2>Trainingsphase</h2>
      <select value={prefs.phase} onChange={(e) => setPrefs({ phase: e.target.value as PhaseSetting })}>
        <option value="auto">Automatisch aus dem Kalender</option>
        <option value="prep">Vorbereitung</option>
        <option value="season">Saison</option>
        <option value="break">Pause (Winter oder Sommer)</option>
      </select>
      <div style={{ fontSize: 20, fontWeight: 700, margin: '10px 0 2px' }}>{ph.name}</div>
      <p className="small muted" style={{ margin: '0 0 8px' }}>{r.auto ? `Automatisch: ${r.reason}` : r.reason} Fokus: {ph.focus}.</p>
      <ul style={{ margin: '0 0 8px', paddingLeft: 18 }}>{ph.points.map((p) => <li key={p} className="small" style={{ marginBottom: 4 }}>{p}</li>)}</ul>
      <div className="small" style={{ marginBottom: 8 }}>Kraft: <b>{ph.strength}</b> · Laufen: <b>{ph.running}</b></div>
      {applied
        ? <p className="small muted" style={{ margin: 0 }}>Deine Wochenplanung nutzt diese Werte ({ph.extraPerWeek} Einheiten + {ph.runsPerWeek} {ph.runsPerWeek === 1 ? 'Lauf' : 'Läufe'}).</p>
        : <button className="btn primary block" onClick={() => setPrefs({ extraPerWeek: ph.extraPerWeek, runsPerWeek: ph.runsPerWeek })}>Für die Wochenplanung übernehmen ({ph.extraPerWeek} Einheiten + {ph.runsPerWeek} {ph.runsPerWeek === 1 ? 'Lauf' : 'Läufe'})</button>}
      <p className="small muted" style={{ marginBottom: 0 }}>Erkennung und Wochenwerte sind Planungsregeln der App, die Krafthäufigkeit stützt sich auf Silva 2015 (<Link to="/sources" style={{ textDecoration: 'underline' }}>Quellen</Link>). Die Vorbereitung lässt sich aus dem Kalender nicht sicher erkennen, bitte dann von Hand wählen.</p>
    </div>
  );
}

function RunGoalCard() {
  const pace = usePace();
  const goal = useLiveQuery(async () => ((await db.settings.get('runGoal'))?.value as RunGoal | undefined) ?? null);
  if (pace === undefined || goal === undefined) return null;
  const g: RunGoal = goal ?? { distance: 'hm', time: '' };
  const save = (p: Partial<RunGoal>) => db.settings.put({ key: 'runGoal', value: { ...g, ...p } });
  const d = DIST[g.distance];
  const secs = parseTime(g.time);
  const prog = pace.base ? equivalentTime(vdot(pace.base.meters, pace.base.seconds), d.meters) : null;
  const weeksLeft = g.date ? Math.floor((new Date(g.date).getTime() - Date.now()) / (7 * 864e5)) : null;
  return (
    <div className="card">
      <h2>Laufziel</h2>
      <div className="grid2">
        <div><label>Strecke</label>
          <select value={g.distance} onChange={(e) => save({ distance: e.target.value as RunGoal['distance'] })}>
            {Object.entries(DIST).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
          </select></div>
        <div><label>Zielzeit (h:mm:ss)</label><input value={g.time} placeholder={g.distance === 'm' ? '3:30:00' : g.distance === 'hm' ? '1:35:00' : '22:00'} onChange={(e) => save({ time: e.target.value })} /></div>
      </div>
      <label>Datum des Laufs (optional)</label>
      <input type="date" value={g.date ?? ''} onChange={(e) => save({ date: e.target.value || undefined })} />
      {secs && <p className="small" style={{ marginBottom: 4 }}>Zielpace: <b>{fmtPace(secs / (d.meters / 1000))} /km</b> ({fmtTime(secs)} / {(d.meters / 1000).toLocaleString('de-DE')} km)</p>}
      {prog != null
        ? <p className="small" style={{ margin: '4px 0' }}>Modellprognose aus deiner Pace-Basis ({pace.base!.label}): <b>{fmtTime(prog)}</b>{secs ? `, ${prog <= secs ? 'Ziel liegt im Bereich deiner aktuellen Form' : `${fmtTime(prog - secs)} langsamer als dein Ziel`}` : ''}. Modellwert nach Daniels-Gilbert; für Marathon nur, wenn das Ausdauertraining dazu passt.</p>
        : <p className="small muted" style={{ margin: '4px 0' }}>Trag unter Training → Laufen eine Pace-Basis ein (z. B. dein Köhlbrandbrückenlauf), dann rechnet die App eine Prognose.</p>}
      {d.plan && <p className="small" style={{ margin: '4px 0 0' }}>Passender Plan: <Link to={`/training/run/${d.plan}`} style={{ textDecoration: 'underline' }}>{d.name} in {d.weeks} Wochen</Link>{weeksLeft != null ? (weeksLeft >= d.weeks! ? `. Bis zum Lauf sind es ${weeksLeft} Wochen: Start spätestens ${d.weeks} Wochen vorher.` : `. Bis zum Lauf sind es nur ${Math.max(0, weeksLeft)} Wochen, der Plan braucht ${d.weeks}.`) : '.'}</p>}
    </div>
  );
}

function TestCard({ t, goal }: { t: TestDef; goal?: number }) {
  const results = useLiveQuery(() => db.testResults.where('testId').equals(t.id).sortBy('date'), [t.id]);
  const [val, setVal] = useState('');
  const [date, setDate] = useState(dateKey(new Date()));
  const [open, setOpen] = useState(false);
  if (!results) return null;
  const parse = (s: string) => (t.unit === 'Zeit' ? parseTime(s) : Number(s.replace(',', '.')));
  const v = parse(val);
  const add = async () => {
    if (v == null || !Number.isFinite(v) || v <= 0) return;
    await db.testResults.add({ testId: t.id, date, value: v });
    if (t.id === 'bodyweight') await db.profile.update('me', { bodyWeightKg: v });
    setVal('');
  };
  const last = results[results.length - 1];
  const vals = results.map((r) => r.value);
  const best = t.better === 'lower' ? Math.min(...vals) : t.better === 'higher' ? Math.max(...vals) : undefined;
  const reached = goal != null && last && (t.better === 'lower' ? last.value <= goal : last.value >= goal);
  const setGoal = async (s: string) => {
    const cur = ((await db.settings.get('testGoals'))?.value as Record<string, number> | undefined) ?? {};
    const g = parse(s);
    if (g && Number.isFinite(g) && g > 0) cur[t.id] = g; else delete cur[t.id];
    await db.settings.put({ key: 'testGoals', value: cur });
  };
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2 style={{ margin: 0 }}>{t.name}</h2><span className="pill">{t.area}</span>
      </div>
      {last
        ? <p className="small" style={{ margin: '8px 0' }}>Zuletzt <b>{fmtTest(t, last.value)}</b>{best != null && results.length > 1 ? ` · Bestwert ${fmtTest(t, best)}` : ''}{goal != null ? ` · Ziel ${fmtTest(t, goal)}${reached ? ' ✓ erreicht' : ''}` : ''}</p>
        : <p className="small muted" style={{ margin: '8px 0' }}>Noch kein Ergebnis. Ablauf unten antippen.</p>}
      {results.length > 0 && <LineChart points={results.map((r) => ({ date: r.date, value: r.value }))} goal={goal} format={(x) => fmtTest(t, x)} label={t.name} />}
      <div className="grid2" style={{ marginTop: 8 }}>
        <div><label>Datum</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div><label>Ergebnis ({t.unit === 'Zeit' ? 'mm:ss' : t.unit})</label><input inputMode={t.unit === 'Zeit' ? 'text' : 'decimal'} value={val} placeholder={t.unit === 'Zeit' ? '21:30' : ''} onChange={(e) => setVal(e.target.value)} /></div>
      </div>
      <button className="btn primary block" style={{ marginTop: 8 }} disabled={v == null || !Number.isFinite(v) || v <= 0} onClick={add}>Eintragen</button>
      {t.better !== 'none' && (
        <><label>Ziel ({t.unit === 'Zeit' ? 'mm:ss' : t.unit}, optional)</label>
          <input key={goal ?? 'none'} inputMode={t.unit === 'Zeit' ? 'text' : 'decimal'} defaultValue={goal != null ? (t.unit === 'Zeit' ? fmtTime(goal) : String(goal).replace('.', ',')) : ''} onBlur={(e) => setGoal(e.target.value)} /></>
      )}
      {t.id === 'run5k' && last && <button className="btn block" style={{ marginTop: 8 }} onClick={() => setPaceBase({ meters: 5000, seconds: last.value, label: `5-km-Test ${new Date(last.date).toLocaleDateString('de-DE')}` })}>Letzte Zeit als Pace-Basis übernehmen</button>}
      <button className="linklike small" style={{ marginTop: 10, textDecoration: 'underline' }} onClick={() => setOpen(!open)}>{open ? 'Ablauf und Einträge ausblenden' : 'Ablauf und Einträge'}</button>
      {open && (
        <>
          <p className="small muted" style={{ margin: '8px 0 4px' }}>Material: {t.equipment}</p>
          <ol style={{ margin: 0, paddingLeft: 18 }}>{t.protocol.map((p) => <li key={p} className="small" style={{ marginBottom: 4 }}>{p}</li>)}</ol>
          {t.sources.includes('mann2015timing') && <p className="small muted">Kleinste sinnvolle Veränderung bei Handstoppung: etwa 0,14 s (Mann 2015). Kleinere Unterschiede sind eher Messrauschen.</p>}
          {results.length > 0 && <ul className="list small" style={{ marginTop: 8 }}>{[...results].reverse().map((r) => (
            <li key={r.id}><span>{new Date(r.date).toLocaleDateString('de-DE')}</span><span>{fmtTest(t, r.value)} <button className="linklike" aria-label="Eintrag löschen" style={{ marginLeft: 10, color: 'var(--danger)' }} onClick={() => db.testResults.delete(r.id!)}>✕</button></span></li>
          ))}</ul>}
        </>
      )}
    </div>
  );
}

export default function Progress() {
  const goals = useLiveQuery(async () => ((await db.settings.get('testGoals'))?.value as Record<string, number> | undefined) ?? {});
  if (!goals) return null;
  return (
    <>
      <PhaseCard />
      <RunGoalCard />
      <div className="card">
        <h2>Tests</h2>
        <ul style={{ margin: 0, paddingLeft: 18 }}>{testsContent.general.map((g) => <li key={g} className="small" style={{ marginBottom: 4 }}>{g}</li>)}</ul>
      </div>
      {testsContent.items.map((t) => <TestCard key={t.id} t={t} goal={goals[t.id]} />)}
      <p className="small muted" style={{ textAlign: 'center' }}>Alle Ergebnisse bleiben auf dem Gerät und sind im Backup enthalten.</p>
    </>
  );
}
