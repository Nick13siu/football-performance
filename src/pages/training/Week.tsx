import { effectiveType } from '../../engine/dayContext';
import { setEventSkipped } from '../../ui/loadEvents';
import { Fragment, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { db } from '../../db/db';
import type { Expected } from '../../db/types';
import { dayKey, type Kind, type Pin, type Pins, type PlanDay, type PlannedSession, type WeekInfo, planGoal, isRestDay } from '../../engine/weekPlan';
import { BUDGET_KINDS, resolvePhase } from '../../engine/phase';
import PlaylistPicks, { PICKS, gearText, pickLabel } from '../../ui/PlaylistPicks';
import { isVacationActive, vacationPlanOk } from '../../ui/useVacation';
import { startWorkout } from '../../db/workouts';
import { LOAD_LABEL } from '../../ui/bits';
import { DIY_KINDS } from '../../engine/diy';
import type { Verdict } from '../../engine/rules';
import { effectiveBudget, useTrainingPrefs } from '../../ui/useTrainingPrefs';
import TrainingTabs from './TrainingTabs';
import { savePins, setExpected } from '../../ui/weekPins';
import { activeChoice, computeWeekPlan, useWeekPlanData, VIDEOS } from '../../ui/useWeekPlan';
import WeekPrefill from '../../ui/WeekPrefill';
import { KIND_STYLE } from '../../ui/WeekTable';
import { calendarStamp, PREFILL_KEY } from '../../ui/weekPins';
import { prefillPins } from '../../engine/weekPrefill';

/** Wie auf der Pläne-Seite: grüner Punkt, sonst „Eingeschränkt“ / „Heute nicht“. */
function VerdictMark({ v }: { v: Verdict }) {
  return v === 'ok' ? <span className="okdot" title="Passt" aria-label="Passt" /> : <span className={`pill ${v === 'caution' ? 'warn' : 'danger'}`}>{v === 'caution' ? 'Eingeschränkt' : 'Heute nicht'}</span>;
}

/** Wochenziel oben (Nick, 24.12.): Ziel = erledigt + noch eingeplant, also genau der Wochenplan. */
function WeekGoalTop({ w, days }: { w: WeekInfo; days: PlanDay[] }) {
  const g = planGoal(w);
  const pct = Math.min(1, g.done / Math.max(1, g.target));
  const kinds = BUDGET_KINDS.filter((k) => w.done[k.id] + w.planned[k.id] > 0);
  const rest = days.filter((d) => d.weekKey === w.key && isRestDay(d)).length;
  return (
    <div className="card wk-goal" id="goal">
      <div className="row" style={{ gap: 14, alignItems: 'center' }}>
        <svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true" style={{ flexShrink: 0 }}>
          <defs><linearGradient id="wgGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f97316" /><stop offset="1" stopColor="#8b5cf6" /></linearGradient></defs>
          <circle cx="32" cy="32" r="27" fill="none" stroke="var(--surface-2)" strokeWidth="8" />
          <circle cx="32" cy="32" r="27" fill="none" stroke="url(#wgGrad)" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${pct * 169.6} 169.6`} transform="rotate(-90 32 32)" />
          <text x="32" y="37" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--text)">{g.done}/{g.target}</text>
        </svg>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ margin: 0 }}>Wochenziel</h2>
          <b className="small">{g.target === 0 ? 'Diese Woche nichts eingeplant' : g.done >= g.target ? 'Ziel geschafft!' : `Noch ${g.target - g.done} Einheit${g.target - g.done === 1 ? '' : 'en'}`}</b>
          {rest > 0 && <div className="small muted">😴 {rest} Ruhetag{rest === 1 ? '' : 'e'}</div>}
        </div>
      </div>
      {kinds.length > 0 && <div className="chips" style={{ flexWrap: 'wrap', margin: '10px 0 0', paddingBottom: 0 }}>{kinds.map((k) => {
        const done = w.done[k.id], t = done + w.planned[k.id];
        const ks = KIND_STYLE[k.id as Kind];
        return <span key={k.id} className="wt-chip" style={{ '--k': done >= t ? 'var(--ok)' : ks?.color } as React.CSSProperties}>{ks?.icon} {k.short} {done}/{t}{done >= t ? ' ✓' : ''}</span>;
      })}</div>}
    </div>
  );
}

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const time = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
const dm = (d: Date) => d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
const EXPECTED: { id: Expected; label: string }[] = [{ id: 'light', label: 'Leicht' }, { id: 'normal', label: 'Normal' }, { id: 'hard', label: 'Hart' }];

export default function Week() {
  const nav = useNavigate();
  const prefs = useTrainingPrefs();
  const [briefOpen, setBriefOpen] = useState(false);
  const [swapMsg, setSwapMsg] = useState<{ bad: boolean; text: string[] } | null>(null);
  const [replanMsg, setReplanMsg] = useState<string | null>(null);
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
  // „Woche neu planen“ (Nick, 24.12.: Knopf tat sichtbar nichts): Vorbefüllung verwerfen, sofort neu rechnen –
  // dabei Arten nach Möglichkeit auf andere Tage legen – und in einem Schritt neu festhalten.
  const replan = async () => {
    const avoid: Record<string, Kind[]> = {};
    const kept: Pins = {};
    for (const [k, v] of Object.entries(data.pins)) {
      if (Array.isArray(v) && v.every((x) => x.auto)) avoid[k] = v.map((x) => x.kind);
      else kept[k] = v;
    }
    const before = days.filter((d) => d.weekKey === week0.key).map((d) => d.sessions.filter((x) => !x.done).map((x) => x.planId + x.sessionKey).join()).join('|');
    const trial = computeWeekPlan(data, prefs, ph.phase, budget, planOk, kept, { maxSessionMin: choice?.maxSessionMin, videoFirst: choice?.videoFirst, avoid });
    const r = prefillPins(trial.days, kept, todayKey);
    await savePins(r.pins, todayKey);
    await db.settings.put({ key: PREFILL_KEY, value: { ...r.prefill, cal: await calendarStamp() } });
    const after = trial.days.filter((d) => d.weekKey === week0.key).map((d) => d.sessions.filter((x) => !x.done).map((x) => x.planId + x.sessionKey).join()).join('|');
    setReplanMsg(after === before ? '✓ Neu geplant – Termine lassen keine andere Verteilung zu.' : '✓ Woche neu verteilt.');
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
      <div className="wide-grid"><WeekGoalTop w={week0} days={days} />
      {replanNote && <div className="notice small" style={{ marginBottom: 12 }}>🔁 {replanNote}</div>}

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

      </div>
      {!vacOn && ph.phase !== 'season' && <PlaylistPicks use={`phase:${ph.phase}`} title={ph.phase === 'break' ? 'Für die Pause aus deiner Playlist' : 'Für die Vorbereitung aus deiner Playlist'} note={ph.phase === 'break' ? 'Jetzt ist Zeit für längere Einheiten, Laufen und Ausgleichssport. Die erste Woche nach der Saison locker angehen.' : 'Athletik und Intervalle für die Vorbereitung. Harte Videos nicht am Tag vor einem Testspiel.'} />}

      <div className="wide-grid three">{days.map((d, i) => {
        const isToday = i === 0;
        const newWeek = i > 0 && d.weekKey !== days[i - 1].weekKey;
        const w = weeks.find((x) => x.key === d.weekKey)!;
        return (
          <Fragment key={d.key}>
            {newWeek && (
              <div className="card span-all" style={{ padding: '10px 16px' }}>
                <b className="small">Woche ab Mo {dm(w.monday)}{w.partial ? ' (Vorschau)' : ''}</b>
                <WeekSummary w={w} compact ski={vacOn && !!data.vacation?.ski} />
              </div>
            )}
            <div className={`card week-day${isToday ? ' today' : ''}${!d.fixed && isRestDay(d) && !d.club ? ' rest' : ''}`}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                <b>{isToday ? 'Heute' : i === 1 ? 'Morgen' : WD[d.date.getDay()]} {dm(d.date)}{d.minutes != null && <span className="small muted" style={{ fontWeight: 400 }}> · {d.minutes} Min Zeit</span>}</b>
                <span className="row" style={{ gap: 6 }}>{d.place && <span className="pill">📍 {d.place}</span>}{d.pinned && ownPin(d.key) && <span className="pill" title="Von dir festgelegt">📌</span>}{d.tag && <span className="pill">{d.tag}</span>}</span>
              </div>
              {d.match && <div className="small wk-ev match" style={{ marginTop: 6 }}>⚽ Spiel {time(d.match.start)}{d.match.title ? ` · ${d.match.title}` : ''}<button className="ev-x" onClick={() => setEventSkipped(d.match!.id!, true)}>Fällt aus</button></div>}
              {d.club && <div className="small wk-ev club" style={{ marginTop: 6 }}>👥 Vereinstraining {time(d.club.start)}{d.clubExpected ? ` · ${EXPECTED.find((x) => x.id === d.clubExpected)?.label}` : ''}<button className="ev-x" onClick={() => setEventSkipped(d.club!.id!, true)}>Fällt aus</button></div>}
              {/* Weitere SpielerPlus-Termine und eigene Absagen (Nick, 24.12.) */}
              {data.events.filter((e) => dayKey(new Date(e.start)) === d.key).sort((a, b) => a.start.localeCompare(b.start)).map((e) => {
                const t = effectiveType(e, data.ov);
                const team = t === 'match' || t === 'club_training';
                if (e.cancelled && team && e.skipReason === 'von dir abgesagt') return <div key={e.id} className="small wk-ev off" style={{ marginTop: 6 }}><s>{t === 'match' ? '⚽' : '👥'} {time(e.start)}</s> fällt aus<button className="ev-x" onClick={() => setEventSkipped(e.id!, false)}>Findet doch statt</button></div>;
                if (e.cancelled || team) return null;
                return <div key={e.id} className="small wk-ev other" style={{ marginTop: 6 }}>📅 {e.title} · {time(e.start)}</div>;
              })}
              {d.pre && <div className="small" style={{ marginTop: 6 }}>Routine: <Link to={d.pre.planId === 'matchday' ? '/matchday' : `/training/plan/${d.pre.planId}`} style={{ textDecoration: 'underline' }}>{d.pre.title}</Link> · {d.pre.minutes} Min</div>}
              {d.fixed && (
                <div className="notice" style={{ marginTop: 8 }}>
                  <b className="small">{d.fixed.title}</b>
                  {d.fixed.planId && <div className="row" style={{ marginTop: 8 }}>{isToday && <button className="btn primary" onClick={() => start(d.fixed!.planId, d.fixed!.sessionKey)}>Starten</button>}<Link className="btn" to={`/training/plan/${d.fixed.planId}`}>Plan ansehen</Link></div>}
                  {d.match && <div style={{ marginTop: 8 }}><Link className="btn" to="/matchday">Spieltag-Ablauf</Link></div>}
                </div>
              )}
              {d.sessions.map((s) => {
                const k = `${d.key}-${s.planId}-${s.title}`;
                return (
                  <div key={k} className={`plan-session ${s.done ? 'done' : 'planned'}`} style={{ '--k': KIND_STYLE[s.kind].color } as React.CSSProperties}>
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      {s.done
                        ? <b className="small" style={{ color: 'var(--ok)' }}>✓ {s.title}</b>
                        : <b><span aria-hidden="true">{KIND_STYLE[s.kind].icon}</span> {s.title}</b>}
                      {s.done ? <span className="small muted">erledigt</span> : <VerdictMark v={s.verdict} />}
                    </div>
                    {!s.done && <div className="small muted"><span className="nowrap">{s.minutes} Min</span>{legOf(s.planId, s.sessionKey) ? ` · Beine ${legOf(s.planId, s.sessionKey)}` : ''}{s.videos?.length || baseVideoOf(s.planId, s.sessionKey) != null ? <> · <span className="nowrap">▶ Video</span></> : ''}{d.club && (s.planId === 'speed_pre_training' || s.kind === 'prehab') ? ' · vor dem Training' : ''}{s.pinned && !s.auto ? ' · 📌' : ''}</div>}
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
              {!d.fixed && d.sessions.length === 0 && <div className="small muted" style={{ marginTop: 6 }}>{d.pinned && ownPin(d.key) ? 'Von dir freigehalten.' : d.club ? (d.pre ? '' : 'Nur Vereinstraining.') : d.minutes === 0 ? 'Keine Zeit eingeplant.' : '😴 Ruhetag'}</div>}
              {d.doneTitles.length > 0 && !d.sessions.some((s) => s.done) && <div className="small" style={{ marginTop: 8, color: 'var(--ok)' }}>✓ Erledigt: {d.doneTitles.join(', ')}</div>}
              {isToday && canSwap && <button className="btn block" style={{ marginTop: 10 }} onClick={swap}>⇄ Heute mit morgen tauschen</button>}
              {isToday && swapMsg && <div className="notice small" style={{ marginTop: 8, borderColor: swapMsg.bad ? 'var(--danger)' : undefined }}>{swapMsg.text.map((t, j) => <div key={j}>{t}</div>)}</div>}
              {isToday && pinnedInView && <button className="linklike small" style={{ marginTop: 8, textDecoration: 'underline', display: 'block' }} onClick={unpin}>Festlegungen aufheben, wieder automatisch planen</button>}
            </div>
          </Fragment>
        );
      })}</div>

      {Object.values(data.pins).some((v) => Array.isArray(v) && v.some((x) => x.auto)) && <button className="btn block" style={{ marginBottom: 10 }} onClick={replan}>🔁 Woche neu planen</button>}
      {replanMsg && <div className="notice small" style={{ marginBottom: 10 }}>{replanMsg}</div>}
      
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

