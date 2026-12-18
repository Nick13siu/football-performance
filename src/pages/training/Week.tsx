import { loadEvents } from '../../ui/loadEvents';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { EventType } from '../../db/types';
import { planWeek } from '../../engine/weekPlan';
import { PHASES, resolvePhase } from '../../engine/phase';
import PlaylistPicks from '../../ui/PlaylistPicks';
import { loadReadiness } from '../../ui/readinessData';
import { isVacationActive, loadVacation, skiWorkouts, vacationPlanOk } from '../../ui/useVacation';
import { startWorkout } from '../../db/workouts';
import { VerdictPill } from '../../ui/bits';
import { useTrainingPrefs } from '../../ui/useTrainingPrefs';
import TrainingTabs from './TrainingTabs';

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const time = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

export default function Week() {
  const nav = useNavigate();
  const prefs = useTrainingPrefs();
  const [open, setOpen] = useState<string | null>(null);
  const data = useLiveQuery(async () => {
    const now = new Date();
    const [events, overrides, workouts, plans, rd, teamLoads, vacation, exercises] = await Promise.all([loadEvents(), db.eventOverrides.toArray(), db.workouts.toArray(), db.plans.toArray(), loadReadiness(now), db.teamLoads.toArray(), loadVacation(), db.exercises.toArray()]);
    const readiness = rd.readiness;
    const ov = new Map<number, EventType>();
    overrides.forEach((o) => o.typeOverride && ov.set(o.eventId, o.typeOverride));
    return { events, ov, workouts, plans, readiness, teamLoads, vacation, exercises };
  }, []);
  if (!data || !prefs) return null;
  const vacOn = isVacationActive(data.vacation);
  const days = planWeek({ events: data.events, overrides: data.ov, workouts: [...data.workouts, ...skiWorkouts(data.vacation)], plans: data.plans, prefs, readinessToday: data.readiness, teamLoads: data.teamLoads, planOk: vacOn ? vacationPlanOk(data.vacation!, data.plans, data.exercises) : undefined });
  const planOf = (id?: string) => data.plans.find((p) => p.id === id);
  const start = async (planId?: string, sessionKey?: string) => {
    const plan = planOf(planId);
    if (plan) nav(`/training/workout/${await startWorkout({ plan, sessionKey })}`);
  };
  const total = days.reduce((n, d) => n + d.sessions.length, 0);
  const ph = resolvePhase(prefs.phase, data.events, new Date(), data.ov, vacOn);
  return (
    <>
      <TrainingTabs />
      <div className="card">
        <h2>Deine nächsten 7 Tage</h2>
        <p className="small" style={{ marginTop: 0 }}>{total} Zusatzeinheiten verteilt um Spiel und Vereinstraining. Ziel: {prefs.extraPerWeek} Einheiten + {prefs.runsPerWeek} Lauf pro Woche (<Link to="/settings" style={{ textDecoration: 'underline' }}>ändern</Link>).</p>
        {!vacOn && ph.phase !== 'break' && (() => {
          const mon = new Date(); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7)); mon.setHours(0, 0, 0, 0);
          const n = data.workouts.filter((w) => w.planId === 'fifa11_part2' && w.finishedAt && new Date(w.finishedAt) >= mon).length;
          return <div className="notice small" style={{ marginBottom: 8 }}><b>Verletzungsschutz: FIFA 11+ Teil 2 diese Woche {n}/2.</b> 12 Min Kraft und Balance (Plank, Nordics, Copenhagen), am besten an MD-4/MD-3 oder vor dem Vereinstraining. Laut FIFA-11+-Handbuch mindestens 2× pro Woche, wenn das Team es nicht schon im Training macht. <Link to="/training/plan/fifa11_part2" style={{ textDecoration: 'underline' }}>Zum Block</Link></div>;
        })()}
        {vacOn && <div className="notice small" style={{ marginBottom: 8 }}>Urlaubsmodus bis {new Date(data.vacation!.to + 'T12:00').toLocaleDateString('de-DE')}: nur Pläne, die mit deinem Urlaubs-Equipment gehen.</div>}
        <p className="small" style={{ marginTop: 0 }}>Phase: <b>{PHASES[ph.phase].name}</b>{ph.auto ? ' (automatisch)' : ''} · <Link to="/progress" style={{ textDecoration: 'underline' }}>Phase und Ziele</Link></p>
        <p className="small muted" style={{ marginBottom: 0 }}>Die Ampel ist dieselbe wie bei der Tagesempfehlung. Reihenfolge und Abstände sind Planungsregeln der App. 1–2 Kraft-Einheiten pro Woche in der Saison stützen sich auf Silva 2015 (<Link to="/sources" style={{ textDecoration: 'underline' }}>Quellen</Link>). Der Plan rechnet sich bei jedem Öffnen neu, z. B. nach einem Check-in oder neuen Terminen.</p>
      </div>
      {!vacOn && ph.phase !== 'season' && <PlaylistPicks use={`phase:${ph.phase}`} title={ph.phase === 'break' ? 'Für die Pause aus deiner Playlist' : 'Für die Vorbereitung aus deiner Playlist'} note={ph.phase === 'break' ? 'Jetzt ist Zeit für längere Einheiten, Laufen und Ausgleichssport. Die erste Woche nach der Saison locker angehen.' : 'Athletik und Intervalle für die Vorbereitung. Harte Videos nicht am Tag vor einem Testspiel.'} />}
      {days.map((d, i) => {
        const isToday = i === 0;
        return (
          <div className="card week-day" key={d.key} style={isToday ? { borderColor: 'var(--accent)' } : undefined}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
              <b>{isToday ? 'Heute' : WD[d.date.getDay()]} {d.date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })}</b>
              {d.tag && <span className="pill">{d.tag}</span>}
            </div>
            {d.match && <div className="small" style={{ marginTop: 6 }}>⚽ Spiel {time(d.match.start)}{d.match.title ? ` · ${d.match.title}` : ''}</div>}
            {d.club && <div className="small" style={{ marginTop: 6 }}>👥 Vereinstraining {time(d.club.start)}</div>}
            {d.fixed && (
              <div className="notice" style={{ marginTop: 8 }}>
                <b className="small">{d.fixed.title}</b> <span className="small muted">{d.fixed.text}</span>
                {d.fixed.planId && <div style={{ marginTop: 8 }}><button className="btn" onClick={() => start(d.fixed!.planId, d.fixed!.sessionKey)}>Starten</button> <Link className="btn" to={`/training/plan/${d.fixed.planId}`}>Ansehen</Link></div>}
                {d.match && <div style={{ marginTop: 8 }}><Link className="btn" to="/matchday">Spieltag-Ablauf</Link></div>}
              </div>
            )}
            {d.sessions.map((s) => {
              const k = `${d.key}-${s.planId}`;
              return (
                <div key={k} style={{ marginTop: 10 }}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <button className="linklike" onClick={() => setOpen(open === k ? null : k)} style={{ textAlign: 'left', fontWeight: 700 }}>{s.title} {open === k ? '▴' : '▾'}</button>
                    <VerdictPill v={s.verdict} />
                  </div>
                  {open === k && <ul style={{ margin: '6px 0', paddingLeft: 18 }}>{s.reasons.map((r, j) => <li key={j} className="small muted">{r}</li>)}</ul>}
                  <div className="row" style={{ marginTop: 6 }}>
                    {isToday && <button className="btn primary" onClick={() => start(s.planId, s.sessionKey)}>Starten</button>}
                    <Link className="btn" to={`/training/plan/${s.planId}`}>Plan ansehen</Link>
                  </div>
                </div>
              );
            })}
            {!d.fixed && d.sessions.length === 0 && <div className="small muted" style={{ marginTop: 6 }}>{d.club ? 'Nur Vereinstraining.' : 'Frei / Erholung.'}</div>}
            {d.doneTitles.length > 0 && <div className="small" style={{ marginTop: 8, color: 'var(--ok)' }}>✓ Erledigt: {d.doneTitles.join(', ')}</div>}
          </div>
        );
      })}
    </>
  );
}
