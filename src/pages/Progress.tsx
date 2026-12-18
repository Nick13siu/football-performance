import { loadEvents } from '../ui/loadEvents';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { EventType } from '../db/types';
import testsContent from '../../content/tests.json';
import { PHASES, SEASON_RHYTHM, resolvePhase, type PhaseSetting } from '../engine/phase';
import { equivalentTime, fmtPace, fmtTime, parseTime, vdot } from '../engine/pace';
import { dateKey } from '../engine/readiness';
import { setPrefs, useTrainingPrefs } from '../ui/useTrainingPrefs';
import { setPaceBase, usePace } from '../ui/usePace';
import LineChart from '../ui/LineChart';
import TimeInput from '../ui/TimeInput';
import { isVacationActive, loadVacation } from '../ui/useVacation';
/** Sprunghöhe aus der Flugzeit: h = g·t²/8 (Steig- und Fallzeit je t/2). */
export const flightHeightCm = (ms: number) => (9.81 * (ms / 1000) ** 2 / 8) * 100;

type TestDef = (typeof testsContent.items)[number];
interface RunGoal { distance: 'k5' | 'k10' | 'hm' | 'm'; time: string; date?: string }
const DIST: Record<RunGoal['distance'], { name: string; meters: number; plan?: string; weeks?: number }> = {
  k5: { name: '5 km', meters: 5000 }, k10: { name: '10 km', meters: 10000 },
  hm: { name: 'Halbmarathon', meters: 21097.5, plan: 'hm12', weeks: 12 }, m: { name: 'Marathon', meters: 42195, plan: 'm16', weeks: 16 },
};

const num = (v: number, d: number) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
function fmtTest(t: TestDef, v: number) {
  if (t.unit === 'Zeit') return fmtTime(v);
  if ('sides' in t && t.sides) return `${num(v, 0)} %`;
  return `${num(v, t.decimals)} ${t.unit}`;
}

function PhaseCard() {
  const prefs = useTrainingPrefs();
  const data = useLiveQuery(async () => {
    const [events, overrides, vac] = await Promise.all([loadEvents(), db.eventOverrides.toArray(), loadVacation()]);
    const ov = new Map<number, EventType>(); overrides.forEach((o) => o.typeOverride && ov.set(o.eventId, o.typeOverride));
    return { events, ov, vacOn: isVacationActive(vac) };
  }, []);
  if (!prefs || !data) return null;
  const r = resolvePhase(prefs.phase, data.events, new Date(), data.ov, data.vacOn);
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
      <details style={{ marginTop: 10 }}>
        <summary className="small" style={{ cursor: 'pointer' }}>Dein Saisonrhythmus</summary>
        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{SEASON_RHYTHM.map((t) => <li key={t} className="small">{t}</li>)}</ul>
        <p className="small muted" style={{ margin: '6px 0 0' }}>Die App erkennt Pause und Vorbereitung aus SpielerPlus: Stehen 10 Tage keine Vereinstermine an, gilt Pause. Nach mindestens 14 Tagen Pause gelten die ersten 5 Wochen als Vorbereitung. Zu Beginn der Vorbereitung erinnert die Glocke an die Tests.</p>
      </details>
      <p className="small muted" style={{ marginBottom: 0 }}>Erkennung und Wochenwerte sind Planungsregeln der App, die Krafthäufigkeit stützt sich auf Silva 2015 (<Link to="/sources" style={{ textDecoration: 'underline' }}>Quellen</Link>). Eine Vorbereitung ohne vorherige Pause im Kalender bitte von Hand wählen.</p>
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
      <div>
        <div><label>Strecke</label>
          <select value={g.distance} onChange={(e) => save({ distance: e.target.value as RunGoal['distance'] })}>
            {Object.entries(DIST).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
          </select></div>
      </div>
      <label>Zielzeit</label>
      <TimeInput value={g.time} onChange={(v) => save({ time: v })} label="Zielzeit" />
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

function TestCard({ t, goal: goalIn }: { t: TestDef; goal?: number }) {
  let goal = goalIn;
  const results = useLiveQuery(() => db.testResults.where('testId').equals(t.id).sortBy('date'), [t.id]);
  const [val, setVal] = useState('');
  const [valL, setValL] = useState('');
  const [valR, setValR] = useState('');
  const sides = 'sides' in t && !!t.sides;
  const unitOf = (x: number) => `${num(x, t.decimals)} ${t.unit}`;
  const [date, setDate] = useState(dateKey(new Date()));
  const [open, setOpen] = useState(false);
  if (!results) return null;
  const parse = (s: string) => (t.unit === 'Zeit' ? parseTime(s) : Number(s.replace(',', '.')));
  const L = Number(valL.replace(',', '.')), R = Number(valR.replace(',', '.'));
  const v = sides ? (L > 0 && R > 0 ? Math.round((Math.min(L, R) / Math.max(L, R)) * 1000) / 10 : null) : parse(val);
  const add = async () => {
    if (v == null || !Number.isFinite(v) || v <= 0) return;
    await db.testResults.add({ testId: t.id, date, value: v, ...(sides ? { left: L, right: R } : {}) });
    setValL(''); setValR('');
    if (t.id === 'bodyweight') await db.profile.update('me', { bodyWeightKg: v });
    setVal('');
  };
  const last = results[results.length - 1];
  const vals = results.map((r) => r.value);
  const best = sides ? undefined : t.better === 'lower' ? Math.min(...vals) : t.better === 'higher' ? Math.max(...vals) : undefined;
  if (sides) goal = 90;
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
      {last && sides && <p className="small" style={{ margin: '8px 0 0' }}>Links <b>{unitOf(last.left ?? 0)}</b> · Rechts <b>{unitOf(last.right ?? 0)}</b></p>}
      {last && sides && last.value < 90 && <div className="notice small" style={{ margin: '6px 0' }}>Seitenverhältnis unter 90 %: Sprung- und Sprintpläne zeigt die App mit Vorsicht an. Die 90-%-Marke kommt aus der Kreuzband-Reha; auch Unverletzte erreichen sie oft nicht (Markström 2022). Bei Schmerzen oder nach Verletzungen mit Physio besprechen.</div>}
      {last
        ? <p className="small" style={{ margin: '8px 0' }}>{sides ? 'Seitenverhältnis' : 'Zuletzt'} <b>{fmtTest(t, last.value)}</b>{best != null && results.length > 1 ? ` · Bestwert ${fmtTest(t, best)}` : ''}{goal != null ? ` · Ziel ${fmtTest(t, goal)}${reached ? ' ✓ erreicht' : ''}` : ''}</p>
        : <p className="small muted" style={{ margin: '8px 0' }}>Noch kein Ergebnis. Ablauf unten antippen.</p>}
      {results.length > 0 && <LineChart points={results.map((r) => ({ date: r.date, value: r.value }))} goal={goal} format={(x) => fmtTest(t, x)} label={t.name} />}
      <div className="grid2" style={{ marginTop: 8 }}>
        <div><label>Datum</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>

        {!sides && t.unit !== 'Zeit' && <div><label>Ergebnis ({t.unit})</label><input inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} /></div>}
      </div>
      {sides && <div className="grid2"><div><label>Links ({t.unit})</label><input inputMode="decimal" value={valL} onChange={(e) => setValL(e.target.value)} /></div><div><label>Rechts ({t.unit})</label><input inputMode="decimal" value={valR} onChange={(e) => setValR(e.target.value)} /></div></div>}
      {t.unit === 'Zeit' && <><label>Ergebnis</label><TimeInput key={`r${results.length}`} value={val} onChange={setVal} hours={false} label="Ergebnis" /></>}
      {t.id === 'cmj' && <><label>Flugzeit aus der Zeitlupe (ms)</label><input inputMode="numeric" placeholder="z. B. 520" onChange={(e) => { const ms = Number(e.target.value); if (ms > 100 && ms < 1500) setVal(String(Math.round(flightHeightCm(ms) * 10) / 10).replace('.', ',')); }} /><p className="small muted" style={{ margin: '4px 0 0' }}>Höhe = 9,81 × Flugzeit² / 8 (freier Fall). Füllt das Ergebnis oben aus.</p></>}
      <button className="btn primary block" style={{ marginTop: 8 }} disabled={v == null || !Number.isFinite(v) || v <= 0} onClick={add}>Eintragen</button>
      {t.better !== 'none' && !sides && (
        <><label>Ziel ({t.unit === 'Zeit' ? 'Zeit' : t.unit}, optional)</label>
          {t.unit === 'Zeit'
            ? <TimeInput key={goal ?? 'none'} value={goal != null ? fmtTime(goal) : ''} onChange={() => undefined} onBlur={setGoal} hours={false} label="Ziel" />
            : <input key={goal ?? 'none'} inputMode="decimal" defaultValue={goal != null ? String(goal).replace('.', ',') : ''} onBlur={(e) => setGoal(e.target.value)} />}</>
      )}
      {t.id === 'run5k' && last && <button className="btn block" style={{ marginTop: 8 }} onClick={() => setPaceBase({ meters: 5000, seconds: last.value, label: `5-km-Test ${new Date(last.date).toLocaleDateString('de-DE')}` })}>Letzte Zeit als Pace-Basis übernehmen</button>}
      <button className="linklike small" style={{ marginTop: 10, textDecoration: 'underline' }} onClick={() => setOpen(!open)}>{open ? 'Ablauf und Einträge ausblenden' : 'Ablauf und Einträge'}</button>
      {open && (
        <>
          <p className="small muted" style={{ margin: '8px 0 4px' }}>Material: {t.equipment}</p>
          <ol style={{ margin: 0, paddingLeft: 18 }}>{t.protocol.map((p) => <li key={p} className="small" style={{ marginBottom: 4 }}>{p}</li>)}</ol>
          {t.sources.includes('mann2015timing') && <p className="small muted">Kleinste sinnvolle Veränderung bei Handstoppung: etwa 0,14 s (Mann 2015). Kleinere Unterschiede sind eher Messrauschen.</p>}
          {results.length > 0 && <ul className="list small" style={{ marginTop: 8 }}>{[...results].reverse().map((r) => (
            <li key={r.id}><span>{new Date(r.date).toLocaleDateString('de-DE')}</span><span>{sides ? `L ${unitOf(r.left ?? 0)} · R ${unitOf(r.right ?? 0)} · ` : ''}{fmtTest(t, r.value)} <button className="linklike" aria-label="Eintrag löschen" style={{ marginLeft: 10, color: 'var(--danger)' }} onClick={() => db.testResults.delete(r.id!)}>✕</button></span></li>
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
      <Link to="/progress/year" className="card" style={{ display: 'block' }}><h2>Jahresbilanz</h2><div className="small muted">Einheiten, Kilometer, bewegte kg, Spielminuten und Check-in-Serie.</div></Link>
      <PhaseCard />
      <RunGoalCard />
      <div className="card" id="tests">
        <h2>Tests</h2>
        <ul style={{ margin: 0, paddingLeft: 18 }}>{testsContent.general.map((g) => <li key={g} className="small" style={{ marginBottom: 4 }}>{g}</li>)}</ul>
      </div>
      {testsContent.items.map((t) => <TestCard key={t.id} t={t} goal={goals[t.id]} />)}
      <p className="small muted" style={{ textAlign: 'center' }}>Alle Ergebnisse bleiben auf dem Gerät und sind im Backup enthalten.</p>
    </>
  );
}
