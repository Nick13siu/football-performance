import { Link, useNavigate } from 'react-router-dom';
import { coachBriefing, hoursSinceHardLegs } from '../engine/briefing';
import { resolvePhase } from '../engine/phase';
import { effectiveType } from '../engine/dayContext';
import { startWorkout } from '../db/workouts';
import { computeWeekPlan, useWeekPlanData } from './useWeekPlan';
import { effectiveBudget, useTrainingPrefs } from './useTrainingPrefs';
import { isVacationActive, vacationPlanOk } from './useVacation';
import { useLoadContext } from './useTraining';

const greeting = (d: Date) => (d.getHours() < 11 ? 'Guten Morgen' : d.getHours() < 18 ? 'Hallo' : 'Guten Abend');

/** Coach-Karte: drei kurze Sätze für heute (Was & Wann, Warum, Ernährung). Gleiche Planung wie die Wochenansicht. */
export default function CoachCard() {
  const nav = useNavigate();
  const data = useWeekPlanData();
  const prefs = useTrainingPrefs();
  const lc = useLoadContext();
  if (!data || !prefs || !lc) return null;
  const now = new Date();
  const vacOn = isVacationActive(data.vacation);
  const ph = resolvePhase(prefs.phase, data.events, now, data.ov, vacOn);
  const planOk = vacOn ? vacationPlanOk(data.vacation!, data.plans, data.exercises) : undefined;
  const { days } = computeWeekPlan(data, prefs, ph.phase, effectiveBudget(prefs, ph.phase), planOk);
  const day = days[0];
  const h = hoursSinceHardLegs(now, data.events, data.workouts, data.expected, (e) => effectiveType(e, data.ov));
  const b = coachBriefing({ now, day, ctx: lc.ctx, checkin: lc.checkin, hoursSinceHardLegs: h });
  const s = b.session;
  const video = s?.planId.startsWith('video:') ? s.planId.slice(6) : undefined;
  const plan = data.plans.find((p) => p.id === (s && !video ? s.planId : b.fixedPlan?.planId));
  const key = s && !video ? s.sessionKey : b.fixedPlan?.sessionKey;
  const start = async () => { if (plan) nav(`/training/workout/${await startWorkout({ plan, sessionKey: key })}`); };
  return (
    <div className="card coach">
      <h2>{greeting(now)}, dein Coach für heute</h2>
      <p className="coach-line"><b>Heute:</b> {b.what}</p>
      <p className="coach-line"><b>Warum?</b> {b.why}</p>
      <p className="coach-line"><b>Ernährung:</b> {b.food}</p>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
        {video && <Link className="btn primary" to={`/training/videos?focus=pick-${video}`}>▶ Video</Link>}
        {plan && <button className="btn primary" onClick={start}>Starten</button>}
        {plan && <Link className="btn" to={`/training/plan/${plan.id}`}>Plan ansehen</Link>}
        {day.match && <Link className="btn primary" to="/matchday">Spieltag-Ablauf</Link>}
        <Link className="btn" to="/training/week">Woche</Link>
      </div>
      <p className="small muted" style={{ margin: '8px 0 0' }}>Aus Kalender{lc.checkin ? ', Wochenplan und Check-in' : ' und Wochenplan'}. Regeln der App, Ernährung nach Abreu 2021 (Spieltag, für Training übertragen).</p>
    </div>
  );
}
