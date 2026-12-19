import { Link } from 'react-router-dom';
import { useCalendar } from '../ui/useCalendar';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { countdown, fmtDateTime, fmtTime, TYPE_LABEL } from '../ui/format';
import { effectiveType } from '../engine/dayContext';
import { recommendToday, type LoadContext, type Recommendation } from '../engine/rules';
import { workoutKind } from '../engine/weekPlan';
import type { Home } from '../engine/homes';
import { PICKS, pickTitle } from '../ui/PlaylistPicks';
import { useLoadContext } from '../ui/useTraining';
import snacks from '../../content/snacks.json';
import { snackSituation } from '../engine/snack';
import { ReadinessCard } from './Health';
import { dailyTip } from '../engine/tips';
import TeamLoadPrompt from '../ui/TeamLoadPrompt';
import { MotivationCard, OpenEntriesCard } from '../ui/MotivationCards';
import CockpitNotices from '../ui/CockpitNotices';
import { setEventSkipped } from '../ui/loadEvents';

const TAG_TEXT: Record<string, string> = {
  MD: 'Spieltag', 'MD-1': 'Tag vor dem Spiel', 'MD-2': '2 Tage vor dem Spiel', 'MD-3': '3 Tage vor dem Spiel',
  'MD-4': '4 Tage vor dem Spiel', 'MD+1': 'Tag nach dem Spiel', 'MD+2': '2 Tage nach dem Spiel',
};

export default function Dashboard() {
  const data = useCalendar();
  const sync = useLiveQuery(() => db.syncStatus.get('spielerplus'));
  const lc = useLoadContext();
  if (!data || !lc) return null;
  const rec0 = recommendToday(lc.ctx, lc.weekWorkouts);
  const vacOk = lc.vacationOk;
  const rec = vacOk && rec0.planId && !vacOk(rec0.planId)
    ? { title: 'Core-Zirkel (Urlaub)', planId: 'core_huber', sessionKey: 'A', reasons: [`Eigentlich wäre „${rec0.title}“ dran, das geht mit deinem Urlaubs-Equipment nicht.`], sources: ['heuristic'] }
    : lc.homeOk && lc.home && rec0.planId && !lc.homeOk(rec0.planId)
      ? homeRec(rec0, lc.home, lc.ctx)
      : rec0;
  const { ctx, overrides, events } = data;
  const snack = snacks.situations.find((x) => x.id === snackSituation(ctx, overrides));
  const today = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  const tip = dailyTip();
  return (
    <>
      <div className="card">
        <h2>Heute</h2>
        <div className="big" style={{ textTransform: 'capitalize' }}>{today}</div>
        {ctx.matchdayTag && <div style={{ marginTop: 8 }}><span className="pill accent">{ctx.matchdayTag}</span> <span className="muted small">{TAG_TEXT[ctx.matchdayTag]}</span></div>}
        {ctx.eventsToday.length === 0
          ? <p className="muted small">Keine Termine heute.</p>
          : <ul className="list">{ctx.eventsToday.map((e) => <li key={e.id}><span>{e.title}</span><span className="muted small">{fmtTime(e.start)} · {TYPE_LABEL[effectiveType(e, overrides)]}</span></li>)}</ul>}
      </div>
      <CockpitNotices />
      <TeamLoadPrompt />
      <OpenEntriesCard />
      <div className="grid2">
        <div className="card">
          <h2>Nächstes Spiel</h2>
          {ctx.nextMatch ? <><div className="big">{countdown(ctx.nextMatch.start)}</div><div className="muted small">{ctx.nextMatch.title}<br />{fmtDateTime(ctx.nextMatch.start)}</div>
            {new Date(ctx.nextMatch.start).getTime() - Date.now() < 3 * 864e5 && <button className="small" style={{ background: 'none', border: 0, padding: '6px 0 0', color: 'var(--warn)', textAlign: 'left' }} onClick={() => { if (window.confirm('Spiel entfällt (z. B. Platzsperre)? Die App plant dann ohne dieses Spiel. In SpielerPlus ändert sich nichts; im Kalender kannst du es wieder zulassen.')) setEventSkipped(ctx.nextMatch!.id!, true); }}>Spiel entfällt?</button>}
          </> : <div className="muted small">Kein Spiel eingetragen</div>}
        </div>
        <div className="card">
          <h2>Nächstes Training</h2>
          {ctx.nextTraining ? <><div className="big">{fmtTime(ctx.nextTraining.start)}</div><div className="muted small">{fmtDateTime(ctx.nextTraining.start)}</div></> : <div className="muted small">Kein Training eingetragen</div>}
        </div>
      </div>
      {events.length === 0 && (
        <div className="card">
          <h2>Kein Kalender auf diesem Gerät</h2>
          <p className="small">Verbinde deinen SpielerPlus-Kalender (Kalender-Passwort eingeben) oder trage Termine manuell ein. Die Trainingssteuerung braucht deine Woche.</p>
          <p className="small muted">Die App speichert alles nur in diesem Browser. Ein anderes Gerät oder ein anderer Browser startet leer. Auf dem iPhone haben Safari und die App auf dem Home-Bildschirm getrennte Speicher.</p>
          <div className="row"><Link className="btn primary" to="/settings/spielerplus">SpielerPlus verbinden</Link><Link className="btn" to="/calendar">Kalender</Link></div>
        </div>
      )}
      {sync?.lastError && <div className="notice error small">SpielerPlus-Sync fehlgeschlagen: {sync.lastError}</div>}
      <div className="card">
        <h2>Regenerationsstatus</h2>
        {lc.readiness
          ? <><ReadinessCard r={lc.readiness} compact /><Link className="small" style={{ textDecoration: 'underline', display: 'inline-block', marginTop: 6 }} to="/health">Details und Quellen</Link></>
          : <><p className="small" style={{ marginTop: 0 }}>Noch kein Check-in heute. 30 Sekunden: Schlaf, Müdigkeit, Muskelkater, Beschwerden.</p><Link className="btn primary" to="/health">Check-in machen</Link></>}
      </div>
      <div className="card">
        <h2>Empfohlene Zusatzeinheit</h2>
        <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 6 }}>{rec.title}</div>
        <ul style={{ margin: '0 0 10px', paddingLeft: 18 }}>{rec.reasons.map((r, i) => <li key={i} className="small muted">{r}</li>)}</ul>
        {rec.planId && <Link className="btn primary" to={`/training/plan/${rec.planId}`}>Plan ansehen</Link>}
        {'videoN' in rec && rec.videoN != null && <Link className="btn primary" to={`/training/videos?focus=pick-${rec.videoN}`}>▶ Video</Link>}
        {ctx.matchdayTag === 'MD' && <Link className="btn primary" to="/matchday">Spieltag-Ablauf</Link>}
        <p className="small muted" style={{ marginBottom: 0 }}>Regelbasiert aus Kalender, deinen letzten Einheiten{lc.readiness ? ' und deinem Check-in' : '. Mit Check-in fließen auch Schlaf, Muskelkater und Beschwerden ein'}.</p>
      </div>
      {ctx.matchdayTag !== 'MD' && !lc.readiness?.noTraining && <MotivationCard ctx={lc.ctx} planOk={vacOk} />}
      <div className="grid2">
        <Link to="/nutrition" className="card" style={{ display: 'block' }}>
          <h2>Snack heute</h2>
          <div className="small"><b>{snack?.title}</b></div>
          <div className="small muted">{snack?.options.slice(0, 2).join(', ')}</div>
        </Link>
        <Link to="/mobility" className="card" style={{ display: 'block' }}>
          <h2>Mobility heute</h2>
          <div className="small">{lc.sitting && ctx.matchdayTag !== 'MD' ? '3–5 Min Hüftbeuger und Brustwirbelsäule (viel Sitzen)' : ctx.matchdayTag === 'MD+1' ? 'Blackroll + Mobility (Regeneration)' : ctx.matchdayTag === 'MD' ? 'Kurz im Aufwärmen' : 'Nach dem Training 10–15 Min rollen'}</div>
        </Link>
      </div>
      <div className="grid2">
        <Link to="/training/week" className="card" style={{ display: 'block' }}>
          <h2>Woche</h2>
          <div className="small">Deine nächsten 7 Tage mit Ampel</div>
        </Link>
        <Link to="/progress" className="card" style={{ display: 'block' }}>
          <h2>Tests &amp; Ziele</h2>
          <div className="small">Phase, Laufziel, Tests mit Diagrammen</div>
        </Link>
      </div>
      <Link to="/health" className="card" style={{ display: 'block' }}>
        <h2>Gesundheitstipp</h2>
        <div className="small"><b>{tip.title}</b></div>
        <div className="small muted">{tip.text}</div>
      </Link>
      <Link to="/guide" className="small muted" style={{ display: 'block', textAlign: 'center', textDecoration: 'underline', margin: '4px 0 12px' }}>So nutzt du ELEVENX</Link>
    </>
  );
}

/** Plan geht am heutigen Ort nicht (Material): Video aus der Playlist gleicher Art, Material laut Titel passend oder unbekannt. */
function homeRec(rec: Recommendation, home: Home, ctx: LoadContext): Recommendation & { videoN?: number } {
  const kind = workoutKind({ planId: rec.planId, sessionKey: rec.sessionKey, title: '', startedAt: '', legLoad: 'none', impact: 'none' });
  const have = new Set(home.equipment);
  const near = (ctx.day.daysToMatch ?? 9) <= 2 || ctx.day.daysSinceMatch === 1;
  const v = PICKS.find((p) => p.kind === kind && p.min && p.min >= (kind === 'core' || kind === 'mobility' ? 4 : 10) && (!p.hard || !near) && (!p.gear || p.gear.every((q) => have.has(q))));
  const why = `Eigentlich wäre „${rec.title}“ dran, dafür fehlt bei „${home.name}“ Material.`;
  if (!v) return { ...rec, planId: undefined, reasons: [why, 'Kein passendes Video gefunden. Im Wochenplaner siehst du, was hier geht.'] };
  return { title: `${pickTitle(v)} (Video)`, reasons: [why, `Video aus deiner Playlist, ${v.min} Min${v.gear ? ', laut Titel ohne weiteres Material' : ', Material laut Titel unbekannt'}.`, ...rec.reasons], sources: rec.sources, videoN: v.n };
}
