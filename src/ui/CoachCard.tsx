import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { coachBriefing, hoursSinceHardLegs } from '../engine/briefing';
import { resolvePhase } from '../engine/phase';
import { effectiveType } from '../engine/dayContext';
import { LEVEL_LABEL } from '../engine/readiness';
import { startWorkout } from '../db/workouts';
import { activeChoice, computeWeekPlan, useWeekPlanData } from './useWeekPlan';
import { dayKey } from '../engine/weekPlan';
import { effectiveBudget, useTrainingPrefs } from './useTrainingPrefs';
import { isVacationActive, vacationPlanOk } from './useVacation';
import { useLoadContext } from './useTraining';
import WeekPrefill from './WeekPrefill';
import { setEventSkipped } from './loadEvents';

const DOT: Record<string, string> = { green: 'var(--ok)', yellow: 'var(--warn)', red: 'var(--danger)', sick: 'var(--danger)' };

/**
 * Kompakte Tageskarte (20.12., Progressive Disclosure): Ampel, MD-Tag, Einheit, ein Satz Begründung.
 * Langer Grund, Ernährung und Quellen erst nach „Warum?“. Gleiche Planung wie die Wochenansicht.
 */
export default function CoachCard() {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const data = useWeekPlanData();
  const prefs = useTrainingPrefs();
  const lc = useLoadContext();
  if (!data || !prefs || !lc) return null;
  const now = new Date();
  const vacOn = isVacationActive(data.vacation);
  const ph = resolvePhase(prefs.phase, data.events, now, data.ov, vacOn);
  const planOk = vacOn ? vacationPlanOk(data.vacation!, data.plans, data.exercises) : undefined;
  const choice = activeChoice(data.weekChoice, dayKey(now));
  const { days } = computeWeekPlan(data, prefs, ph.phase, choice?.budget ?? effectiveBudget(prefs, ph.phase), planOk, data.pins, { maxSessionMin: choice?.maxSessionMin, videoFirst: choice?.videoFirst });
  const day = days[0];
  const h = hoursSinceHardLegs(now, data.events, data.workouts, data.expected, (e) => effectiveType(e, data.ov));
  const b = coachBriefing({ now, day, ctx: lc.ctx, checkin: lc.checkin, hoursSinceHardLegs: h });
  const s = b.session;
  const video = s?.planId.startsWith('video:') ? s.planId.slice(6) : undefined;
  const plan = data.plans.find((p) => p.id === (s && !video ? s.planId : b.fixedPlan?.planId));
  const key = s && !video ? s.sessionKey : b.fixedPlan?.sessionKey;
  const start = async () => { if (plan) nav(`/training/workout/${await startWorkout({ plan, sessionKey: key })}`); };
  const rd = lc.readiness;
  const tag = lc.ctx.day.matchdayTag;
  const match = lc.ctx.day.nextMatch;
  const matchSoon = match?.id != null && new Date(match.start).getTime() - now.getTime() < 3 * 864e5;
  return (
    <div className="card coach" id="today">
      <WeekPrefill days={days} pins={data.pins} />
      <div className="hero-top">
        {rd && rd.level !== 'green' && <Link to="/health" className="hero-status"><span className="dot" style={{ background: DOT[rd.level] }} />{LEVEL_LABEL[rd.level]}</Link>}
        {!rd && <Link to="/health" className="hero-status muted"><span className="dot" style={{ background: 'var(--border)' }} />Check-in offen</Link>}
        {tag && <span className="pill accent">{tag}</span>}
        <span className="small muted" style={{ marginLeft: 'auto' }}>{now.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })}</span>
      </div>
      <div className="hero-head">{b.head}</div>
      <div className="hero-reason">{b.reason}</div>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {video && <Link className="btn primary" to={`/training/videos?focus=pick-${video}`}>▶ Video</Link>}
        {plan && !video && <button className="btn primary" onClick={start}>▶ Starten</button>}
        {day.match && <Link className="btn primary" to="/matchday">Spieltag-Ablauf</Link>}
        <button className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>Warum? {open ? '▴' : '▾'}</button>
      </div>
      {open && (
        <div className="hero-more">
          <p><b>Heute:</b> {b.what}</p>
          <p><b>Warum:</b> {b.why}</p>
          <p><b>Essen:</b> {b.food}</p>
          <p className="small">
            {plan && <><Link to={`/training/plan/${plan.id}`}>Plan ansehen</Link> · </>}
            <Link to="/training/week">Woche</Link>
            {matchSoon && <> · <button className="linkbtn" onClick={() => { if (window.confirm('Spiel entfällt (z. B. Platzsperre)? Die App plant dann ohne dieses Spiel. In SpielerPlus ändert sich nichts; im Kalender kannst du es wieder zulassen.')) setEventSkipped(match!.id!, true); }}>Spiel entfällt?</button></>}
          </p>
          <p className="small muted" style={{ marginBottom: 0 }}>Aus Kalender{lc.checkin ? ', Wochenplan und Check-in' : ' und Wochenplan'}. Regeln der App; Ernährung nach Abreu 2021 (Spieltag, auf Training übertragen).</p>
        </div>
      )}
    </div>
  );
}
