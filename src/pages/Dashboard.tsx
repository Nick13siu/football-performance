import { Link } from 'react-router-dom';
import { useCalendar } from '../ui/useCalendar';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useLoadContext } from '../ui/useTraining';
import TeamLoadPrompt from '../ui/TeamLoadPrompt';
import WeekTable from '../ui/WeekTable';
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
  const { events } = data;
  return (
    <>
      {events.length === 0 && (
        <div className="card">
          <h2>Kein Kalender auf diesem Gerät</h2>
          <p className="small" style={{ marginTop: 0 }}>Ohne deine Termine kann die App nicht planen.</p>
          <details className="small muted"><summary>Warum leer?</summary>Die App speichert alles nur in diesem Browser. Auf dem iPhone haben Safari und die App auf dem Home-Bildschirm getrennte Speicher.</details>
          <div className="row" style={{ marginTop: 10 }}><Link className="btn primary" to="/settings/spielerplus">SpielerPlus verbinden</Link><Link className="btn" to="/settings?focus=sync">Anderes Gerät verbinden</Link></div>
        </div>
      )}
      <p className="quote">„{quoteOfDay()}“</p>
      <div className="split"><div>
      <CoachCard />
      <MuscleFigure />
      </div><div>
      <WeekTable />
      {!lc.checkin && <Link to="/health" className="card minitile" style={{ borderColor: 'var(--accent)' }}><span className="ico">☀️</span><span style={{ flex: 1 }}><b>Check-in</b><span>30 Sekunden</span></span><span className="muted">›</span></Link>}
      <TeamLoadPrompt />
      <CockpitNotices />
      {sync?.lastError && <div className="notice error small">SpielerPlus-Sync fehlgeschlagen: {sync.lastError}</div>}
      </div></div>
    </>
  );
}
