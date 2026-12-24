import { Link } from 'react-router-dom';
import { useCalendar } from '../ui/useCalendar';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useLoadContext } from '../ui/useTraining';
import snacks from '../../content/snacks.json';
import { snackSituation } from '../engine/snack';
import TeamLoadPrompt from '../ui/TeamLoadPrompt';
import { WeekLine } from '../ui/MotivationCards';
import CockpitNotices from '../ui/CockpitNotices';
import CoachCard from '../ui/CoachCard';
import MuscleFigure from '../ui/MuscleFigure';
import { quoteOfDay } from '../engine/quotes';

/** Cockpit (20.12.): eine Tageskarte, offene Abfragen nur bei Bedarf, zwei Kacheln, eine Wochenzeile. */
export default function Dashboard() {
  const data = useCalendar();
  const sync = useLiveQuery(() => db.syncStatus.get('spielerplus'));
  const lc = useLoadContext();
  if (!data || !lc) return null;
  const { ctx, overrides, events } = data;
  const snack = snacks.situations.find((x) => x.id === snackSituation(ctx, overrides));
  const tag = ctx.matchdayTag;
  const mobility = lc.sitting && tag !== 'MD' ? 'Hüfte & Rücken · 5 Min' : tag === 'MD+1' ? 'Blackroll · 15 Min' : tag === 'MD' ? 'Im Aufwärmen' : 'Nach dem Training rollen';
  return (
    <>
      {events.length === 0 && (
        <div className="card">
          <h2>Kein Kalender auf diesem Gerät</h2>
          <p className="small" style={{ marginTop: 0 }}>Ohne deine Termine kann die App nicht planen.</p>
          <details className="small muted"><summary>Warum leer?</summary>Die App speichert alles nur in diesem Browser. Auf dem iPhone haben Safari und die App auf dem Home-Bildschirm getrennte Speicher.</details>
          <div className="row" style={{ marginTop: 10 }}><Link className="btn primary" to="/settings/spielerplus">SpielerPlus verbinden</Link><Link className="btn" to="/calendar">Kalender</Link></div>
        </div>
      )}
      <p className="quote">„{quoteOfDay()}“</p>
      <CoachCard />
      <MuscleFigure />
      {!lc.checkin && <Link to="/health" className="card minitile" style={{ borderColor: 'var(--accent)' }}><span className="ico">☀️</span><span style={{ flex: 1 }}><b>Check-in</b><span>30 Sekunden</span></span><span className="muted">›</span></Link>}
      <TeamLoadPrompt />
      <CockpitNotices />
      {sync?.lastError && <div className="notice error small">SpielerPlus-Sync fehlgeschlagen: {sync.lastError}</div>}
      <div className="grid2">
        <Link to="/nutrition" className="card minitile"><span className="ico">🍽</span><span><b>{snack?.options[0] ?? snack?.title}</b><span>Snack heute</span></span></Link>
        <Link to="/mobility" className="card minitile"><span className="ico">🧘</span><span><b>{mobility}</b><span>Mobility</span></span></Link>
      </div>
      <WeekLine ctx={ctx} />
    </>
  );
}
