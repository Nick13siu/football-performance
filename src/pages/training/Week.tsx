import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { db } from '../../db/db';
import type { Expected } from '../../db/types';
import { DEFAULT_CAPACITY, dayKey, type Kind, type Pin, type Pins, type PlanDay, type PlannedSession, type WeekInfo } from '../../engine/weekPlan';
import { BUDGET_KINDS, PHASES, resolvePhase, type Budget } from '../../engine/phase';
import PlaylistPicks, { PICKS, gearText, pickLabel } from '../../ui/PlaylistPicks';
import { isVacationActive, vacationPlanOk } from '../../ui/useVacation';
import { startWorkout } from '../../db/workouts';
import { LOAD_LABEL } from '../../ui/bits';
import { DIY_KINDS } from '../../engine/diy';
import type { Verdict } from '../../engine/rules';
import { effectiveBudget, holidayActive, modeOf, setPrefs, useTrainingPrefs, type TrainingPrefs } from '../../ui/useTrainingPrefs';
import TrainingTabs from './TrainingTabs';
import { savePins, setExpected } from '../../ui/weekPins';
import { activeChoice, computeWeekPlan, useWeekPlanData, VIDEOS } from '../../ui/useWeekPlan';
import WeekChoice from '../../ui/WeekChoice';
import { MotivationCard } from '../../ui/MotivationCards';
import WeekPrefill from '../../ui/WeekPrefill';
import { replanWeek } from '../../ui/weekPins';
import { useLoadContext } from '../../ui/useTraining';

/** Wie auf der Pläne-Seite: grüner Punkt, sonst „Eingeschränkt“ / „Heute nicht“. */
function VerdictMark({ v }: { v: Verdict }) {
  return v === 'ok' ? <span className="okdot" title="Passt" aria-label="Passt" /> : <span className={`pill ${v === 'caution' ? 'warn' : 'danger'}`}>{v === 'caution' ? 'Eingeschränkt' : 'Heute nicht'}</span>;
}

function WeekGoal({ planOk }: { planOk?: (id: string) => boolean }) {
  const lc = useLoadContext();
  return lc ? <MotivationCard ctx={lc.ctx} planOk={planOk ?? lc.vacationOk} /> : null;
}

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WD_ORDER = [1, 2, 3, 4, 5, 6, 0];
const time = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const dm = (d: Date) => d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
const EXPECTED: { id: Expected; label: string }[] = [{ id: 'light', label: 'Leicht' }, { id: 'normal', label: 'Normal' }, { id: 'hard', label: 'Hart' }];

export default function Week() {
  const nav = useNavigate();
  const prefs = useTrainingPrefs();
  const [open, setOpen] = useState<string | null>(null);
  const [briefOpen, setBriefOpen] = useState(false);
  const [swapMsg, setSwapMsg] = useState<{ bad: boolean; text: string[] } | null>(null);
  const data = useWeekPlanData();
  if (!data || !prefs) return null;
  const now = new Date();
  const baseVideoOf = (planId: string, key: string) => data.plans.find((p) => p.id === planId)?.sessions.find((x) => x.key === key)?.video;
  const legOf = (planId: string, key: string) => { const pl = data.plans.find((p) => p.id === planId); if (!pl) return undefined; const l = pl.sessions.find((x) => x.key === key)?.legLoad ?? pl.legLoad; return LOAD_LABEL[l]; };
  const vacOn = isVacationActive(data.vacation);
  const ph = resolvePhase(prefs.phase, data.events, now, data.ov, vacOn);
  const baseBudget = effectiveBudget(prefs, ph.phase);
  const choice = activeChoice(data.weekChoice, dayKey(now));
  const budget = choice?.budget ?? baseBudget;
  const planOk = vacOn ? vacationPlanOk(data.vacation!, data.plans, data.exercises) : undefined;
  const run = (pins: Pins) => computeWeekPlan(data, prefs, ph.phase, budget, planOk, pins, { maxSessionMin: choice?.maxSessionMin, videoFirst: choice?.videoFirst });
  const { days, weeks, replanNote } = run(data.pins);
  const planOf = (id?: string) => data.plans.find((p) => p.id === id);
  const start = async (planId?: string, sessionKey?: string) => {
    const plan = planOf(planId);
    if (plan) nav(`/training/workout/${await startWorkout({ plan, sessionKey })}`);
  };
  const logVideo = async (planId: string, title: string, minutes: number, kind: Kind) => {
    const end = new Date(); const begin = new Date(end.getTime() - minutes * 60000);
    const v = VIDEOS.find((x) => `video:${x.n}` === planId);
    await db.workouts.add({ title, planId, startedAt: begin.toISOString(), finishedAt: end.toISOString(), durationMin: minutes, legLoad: kind === 'legs' ? (v?.hard ? 'high' : 'medium') : kind === 'speed' || kind === 'zone2' ? 'medium' : kind === 'core' ? 'low' : 'none', impact: kind === 'speed' || (kind === 'legs' && v?.hard) ? 'high' : 'none' });
  };
  const week0 = weeks[0];
  const todayKey = days[0].key;
  const briefing = days.slice(0, 7).filter((d) => d.club);
  const openBrief = briefing.filter((d) => !d.clubExpected).length;
  // Eigene Festlegungen (nicht die Montags-Vorbefüllung)
  const ownPin = (k: string) => { const v = data.pins[k]; return !!v && !(Array.isArray(v) && v.every((x) => x.auto)); };
  const pinnedInView = days.some((d) => d.pinned && ownPin(d.key));

  const toPin = (s: PlannedSession | undefined, target: PlanDay): Pin | 'none' => {
    if (!s) return 'none';
    if (s.kind === 'speed' && s.planId === 'speed_pre_training' && !target.club) return { kind: 'speed', planId: 'speed_stages', sessionKey: 'S1', title: 'Schnelligkeit S1', minutes: 35 };
    if (s.kind === 'speed' && s.planId === 'speed_stages' && target.club && prefs.speedBeforeClub) return { kind: 'speed', planId: 'speed_pre_training', sessionKey: 'A', title: 'Schnelligkeit vor dem Training', minutes: 30 };
    return { kind: s.kind, planId: s.planId, sessionKey: s.sessionKey, title: s.title, minutes: s.minutes };
  };
  const t0 = days[0], t1 = days[1];
  const canSwap = !t0.match && !t1.match && !t0.sessions.some((s) => s.done) && (t0.sessions.length > 0 || t1.sessions.length > 0);
  const swap = async () => {
    const next: Pins = { ...data.pins, [t0.key]: toPin(t1.sessions[0], t0), [t1.key]: toPin(t0.sessions[0], t1) };
    const trial = run(next);
    const moved = [...trial.days[0].sessions, ...trial.days[1].sessions].filter((s) => s.pinned);
    const bad = moved.filter((s) => s.verdict === 'avoid');
    if (bad.length) {
      setSwapMsg({ bad: true, text: [`Tausch nicht möglich: ${bad.map((s) => s.title).join(', ')} wäre rot.`, ...bad.flatMap((s) => s.reasons.slice(0, 2))] });
      return;
    }
    await savePins(next, todayKey);
    const warn = moved.filter((s) => s.verdict === 'caution');
    setSwapMsg({ bad: false, text: warn.length ? ['Getauscht. Hinweis:', ...warn.flatMap((s) => s.reasons.slice(0, 2))] : ['Getauscht. Die Ampel hat für beide Tage nichts einzuwenden.'] });
  };
  const unpin = async () => {
    const next: Pins = { ...data.pins };
    days.forEach((d) => { if (ownPin(d.key)) delete next[d.key]; });
    await savePins(next, todayKey);
    setSwapMsg(null);
  };

  return (
    <>
      <WeekPrefill days={days} pins={data.pins} />
      <TrainingTabs />
      <div className="card">
        <h2>Deine nächsten 10 Tage</h2>
        <WeekSummary w={week0} ski={vacOn && !!data.vacation?.ski} />
        {replanNote && <div className="notice small" style={{ marginTop: 8 }}>🔁 {replanNote}</div>}
        {vacOn && <div className="notice small" style={{ marginTop: 8 }}>Urlaubsmodus bis {new Date(data.vacation!.to + 'T12:00').toLocaleDateString('de-DE')}: nur Material vor Ort.</div>}
        <HolidaySwitch prefs={prefs} now={now} phaseSeason={ph.phase === 'season'} />
        <p className="small" style={{ marginBottom: 0 }}>Phase: <b>{PHASES[ph.phase].name}</b>{ph.auto ? ' (automatisch)' : ''} · Modus: <b>{modeOf(prefs, ph.phase, now) === 'season' ? 'Saison' : 'Ferien'}</b> · <Link to="/progress" style={{ textDecoration: 'underline' }}>Phase und Ziele</Link> · <a href="#planner-settings" onClick={(e) => { e.preventDefault(); document.getElementById('planner-settings')?.setAttribute('open', ''); document.getElementById('planner-settings')?.scrollIntoView({ behavior: 'smooth' }); }} style={{ textDecoration: 'underline' }}>Planung einstellen</a></p>
      </div>

      {briefing.length > 0 && (
        <div className="card" id="briefing">
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
            <h2 style={{ margin: 0 }}>Wochen-Briefing</h2>
            <span className="pill">{openBrief ? `${openBrief} offen` : '✓ erledigt'}</span>
          </div>
          {openBrief === 0 && !briefOpen
            ? <p className="small muted" style={{ marginBottom: 0 }}>{briefing.map((d) => `${WD[d.date.getDay()]} ${EXPECTED.find((x) => x.id === d.clubExpected)?.label}`).join(' · ')} · <button className="linklike" style={{ textDecoration: 'underline' }} onClick={() => setBriefOpen(true)}>ändern</button></p>
            : <>
              
              <ul className="list">{briefing.map((d) => {
                const rated = d.club!.id != null && data.teamLoads.some((t) => t.eventId === d.club!.id);
                return (
                  <li key={d.key} style={{ flexWrap: 'wrap' }}>
                    <span className="small"><b>{WD[d.date.getDay()]} {dm(d.date)}</b> {time(d.club!.start)}</span>
                    {rated
                      ? <span className="small muted">bewertet: {EXPECTED.find((x) => x.id === d.clubExpected)?.label}</span>
                      : <span className="chips" style={{ margin: 0, paddingBottom: 0 }}>{EXPECTED.map((x) => (
                        <button key={x.id} type="button" className={`chip ${data.expected.get(d.club!.id!) === x.id ? 'on' : ''}`} onClick={() => setExpected(d.club!.id!, data.expected.get(d.club!.id!) === x.id ? undefined : x.id)}>{x.label}</button>
                      ))}</span>}
                  </li>
                );
              })}</ul>
              {openBrief === 0 && <button className="btn" style={{ marginTop: 8 }} onClick={() => setBriefOpen(false)}>Fertig</button>}
            </>}
        </div>
      )}

      {!vacOn && ph.phase !== 'season' && <PlaylistPicks use={`phase:${ph.phase}`} title={ph.phase === 'break' ? 'Für die Pause aus deiner Playlist' : 'Für die Vorbereitung aus deiner Playlist'} note={ph.phase === 'break' ? 'Jetzt ist Zeit für längere Einheiten, Laufen und Ausgleichssport. Die erste Woche nach der Saison locker angehen.' : 'Athletik und Intervalle für die Vorbereitung. Harte Videos nicht am Tag vor einem Testspiel.'} />}

      {days.map((d, i) => {
        const isToday = i === 0;
        const newWeek = i > 0 && d.weekKey !== days[i - 1].weekKey;
        const w = weeks.find((x) => x.key === d.weekKey)!;
        return (
          <div key={d.key}>
            {newWeek && (
              <div className="card" style={{ padding: '10px 16px' }}>
                <b className="small">Woche ab Mo {dm(w.monday)}{w.partial ? ' (Vorschau)' : ''}</b>
                <WeekSummary w={w} compact ski={vacOn && !!data.vacation?.ski} />
              </div>
            )}
            <div className="card week-day" style={isToday ? { borderColor: 'var(--accent)' } : undefined}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                <b>{isToday ? 'Heute' : i === 1 ? 'Morgen' : WD[d.date.getDay()]} {dm(d.date)}{d.minutes != null && <span className="small muted" style={{ fontWeight: 400 }}> · {d.minutes} Min Zeit</span>}</b>
                <span className="row" style={{ gap: 6 }}>{d.place && <span className="pill">📍 {d.place}</span>}{d.pinned && ownPin(d.key) && <span className="pill" title="Von dir festgelegt">📌</span>}{d.tag && <span className="pill">{d.tag}</span>}</span>
              </div>
              {d.match && <div className="small" style={{ marginTop: 6 }}>⚽ Spiel {time(d.match.start)}{d.match.title ? ` · ${d.match.title}` : ''}</div>}
              {d.club && <div className="small" style={{ marginTop: 6 }}>👥 Vereinstraining {time(d.club.start)}{d.clubExpected ? ` · ${EXPECTED.find((x) => x.id === d.clubExpected)?.label}` : ''}</div>}
              {d.pre && <div className="small" style={{ marginTop: 6 }}>Routine: <Link to={d.pre.planId === 'matchday' ? '/matchday' : `/training/plan/${d.pre.planId}`} style={{ textDecoration: 'underline' }}>{d.pre.title}</Link> · {d.pre.minutes} Min</div>}
              {d.fixed && (
                <div className="notice" style={{ marginTop: 8 }}>
                  <b className="small">{d.fixed.title}</b>
                  {d.fixed.text && <details className="small muted"><summary>Warum? ▾</summary>{d.fixed.text}</details>}
                  {d.fixed.planId && <div className="row" style={{ marginTop: 8 }}>{isToday && <button className="btn primary" onClick={() => start(d.fixed!.planId, d.fixed!.sessionKey)}>Starten</button>}<Link className="btn" to={`/training/plan/${d.fixed.planId}`}>Plan ansehen</Link></div>}
                  {d.match && <div style={{ marginTop: 8 }}><Link className="btn" to="/matchday">Spieltag-Ablauf</Link></div>}
                </div>
              )}
              {d.sessions.map((s) => {
                const k = `${d.key}-${s.planId}-${s.title}`;
                return (
                  <div key={k} className={`plan-session ${s.done ? 'done' : 'planned'}`}>
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      {s.done
                        ? <b className="small" style={{ color: 'var(--ok)' }}>✓ {s.title}</b>
                        : <button className="linklike" onClick={() => setOpen(open === k ? null : k)} style={{ textAlign: 'left', fontWeight: 700 }}>{s.title} {open === k ? '▴' : '▾'}</button>}
                      {s.done ? <span className="small muted">erledigt</span> : <VerdictMark v={s.verdict} />}
                    </div>
                    {!s.done && <div className="small muted"><span className="nowrap">{s.minutes} Min</span>{legOf(s.planId, s.sessionKey) ? ` · Beine ${legOf(s.planId, s.sessionKey)}` : ''}{s.videos?.length || baseVideoOf(s.planId, s.sessionKey) != null ? <> · <span className="nowrap">▶ Video</span></> : ''}{d.club && (s.planId === 'speed_pre_training' || s.kind === 'prehab') ? ' · vor dem Training' : ''}{s.pinned && !s.auto ? ' · 📌' : ''}</div>}
                    {open === k && <ul style={{ margin: '6px 0', paddingLeft: 18 }}>{s.reasons.map((r, j) => <li key={j} className="small muted">{r}</li>)}</ul>}
                    {!s.done && s.planId.startsWith('video:') && (
                      <>
                        <div className="small muted">Video aus deiner Playlist · {(() => { const pk = PICKS.find((p) => `video:${p.n}` === s.planId); return pk ? gearText(pk) : 'Material nicht geprüft'; })()}</div>
                        <div className="row" style={{ marginTop: 6 }}>
                          <Link className="btn primary" to={`/training/videos?focus=pick-${s.planId.slice(6)}`}>▶ Video</Link>
                          {isToday && <button className="btn" onClick={() => logVideo(s.planId, s.title, s.minutes, s.kind)}>✓ Gemacht</button>}
                        </div>
                      </>
                    )}
                    {!s.done && s.planId && !s.planId.startsWith('video:') && (
                      <div className="row" style={{ marginTop: 6 }}>
                        {(DIY_KINDS as string[]).includes(s.kind)
                          // Jeder Tag öffnet direkt im DIY, vorbefüllt mit Video und Übungen der Einheit (Nick, 24.12.).
                          ? <Link className={`btn ${isToday ? 'primary' : ''}`} style={{ flex: 1 }} to={`/training/diy/${s.kind}${s.planId.startsWith('diy_') ? '' : `?from=${s.planId}:${s.sessionKey}`}`}>{isToday ? 'Öffnen' : 'Ansehen'}</Link>
                          : isToday && <button className="btn primary" onClick={() => start(s.planId, s.sessionKey)}>Starten</button>}
                        <Link className="btn" to={`/training/plan/${s.planId}`}>Plan</Link>
                      </div>
                    )}
                    {!s.done && baseVideoOf(s.planId, s.sessionKey) != null && (() => { const v = PICKS.find((x) => x.n === baseVideoOf(s.planId, s.sessionKey)); return v ? <div className="small" style={{ marginTop: 6 }}>▶ Basis: <span className="nowrap">{pickLabel(v)}</span></div> : null; })()}
                    {!s.done && baseVideoOf(s.planId, s.sessionKey) == null && s.videos && s.videos.length > 0 && (
                      <div className="small" style={{ marginTop: 6 }}>{s.videos.map((v) => <div key={v.n}><Link to={`/training/videos?focus=pick-${v.n}`} style={{ textDecoration: 'underline' }}><span className="nowrap">▶ {v.title} · {v.min} Min</span></Link> {v.hard && <span className="muted">· hart</span>}</div>)}</div>
                    )}
                  </div>
                );
              })}
              {!d.fixed && d.sessions.length === 0 && <div className="small muted" style={{ marginTop: 6 }}>{d.pinned && ownPin(d.key) ? 'Von dir freigehalten.' : d.club ? (d.pre ? '' : 'Nur Vereinstraining.') : d.minutes === 0 ? 'Keine Zeit eingeplant.' : 'Frei / Erholung.'}</div>}
              {d.doneTitles.length > 0 && !d.sessions.some((s) => s.done) && <div className="small" style={{ marginTop: 8, color: 'var(--ok)' }}>✓ Erledigt: {d.doneTitles.join(', ')}</div>}
              {isToday && canSwap && <button className="btn block" style={{ marginTop: 10 }} onClick={swap}>⇄ Heute mit morgen tauschen</button>}
              {isToday && swapMsg && <div className="notice small" style={{ marginTop: 8, borderColor: swapMsg.bad ? 'var(--danger)' : undefined }}>{swapMsg.text.map((t, j) => <div key={j}>{t}</div>)}</div>}
              {isToday && pinnedInView && <button className="linklike small" style={{ marginTop: 8, textDecoration: 'underline', display: 'block' }} onClick={unpin}>Festlegungen aufheben, wieder automatisch planen</button>}
            </div>
          </div>
        );
      })}

      {Object.values(data.pins).some((v) => Array.isArray(v) && v.some((x) => x.auto)) && <button className="btn block" style={{ marginBottom: 10 }} onClick={() => replanWeek(data.pins, todayKey)}>Woche neu planen</button>}
      <details className="card" style={{ padding: '12px 16px' }}>
        <summary><b>Andere Wochen-Vorschläge</b></summary>
        <WeekChoice data={data} prefs={prefs} phase={ph.phase} base={baseBudget} planOk={planOk} />
      </details>
      <WeekGoal planOk={planOk} />
      <PlannerSettings prefs={prefs} budget={baseBudget} />
      
    </>
  );
}

function WeekSummary({ w, compact, ski }: { w: WeekInfo; compact?: boolean; ski?: boolean }) {
  const kinds = BUDGET_KINDS.filter((k) => w.target[k.id] > 0 || w.done[k.id] > 0);
  // Skiurlaub: Beine und Speed bewusst pausiert, kein „fehlt“ (Nick, 24.12.).
  const paused: string[] = ski ? w.missing.filter((k) => k === 'legs' || k === 'speed') : [];
  const rest = w.missing.filter((k) => !paused.includes(k));
  const miss = rest.length ? [...new Set(rest)].map((k) => `${rest.filter((x) => x === k).length}× ${BUDGET_KINDS.find((b) => b.id === k)?.short ?? 'Mobility'}`).join(', ') : '';
  return (
    <div style={{ marginTop: compact ? 4 : 0 }}>
      {!compact && <div className="chips" style={{ flexWrap: 'wrap', marginBottom: 6 }}>{kinds.map((k) => {
        const done = w.done[k.id], target = w.target[k.id];
        return <span key={k.id} className="pill" style={done >= target ? { borderColor: 'var(--ok)', color: 'var(--ok)' } : undefined}>{k.short} {done}/{target}{done >= target ? ' ✓' : ''}</span>;
      })}</div>}
      <div className="small">Teamwoche: <b>{w.points} von {w.limit} Punkten</b>{w.full ? '' : ` · noch eingeplant: ${BUDGET_KINDS.map((k) => w.planned[k.id] ? `${w.planned[k.id]}× ${k.short}` : '').filter(Boolean).join(', ') || 'nichts'}`}</div>
      {w.full && <div className="notice small" style={{ marginTop: 6 }}><b>Kalender bereits voll – nur 1–2× kurzes Oberkörper-EMOM + Mobility.</b> Keine Zusatz-Beine, kein Speed und keine Läufe in dieser Woche (Planungsregel der App, Grenze einstellbar).</div>}
      {paused.length > 0 && <div className="small muted" style={{ marginTop: 4 }}>Ski: Beine und Speed pausiert.</div>}
      {miss && <div className="small muted" style={{ marginTop: 4 }}>Kein passender Tag für: {miss}.</div>}
    </div>
  );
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

function PlannerSettings({ prefs, budget }: { prefs: TrainingPrefs; budget: Budget }) {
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
