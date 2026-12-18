import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { dateKey } from '../engine/readiness';
import { garminDay, loadImported, openActivities, syncGarmin, useGarmin } from '../garmin/sync';

const fmt = (iso?: string) => iso ? new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–';

/** Garmin Connect über die offizielle Personal API, Abruf in GitHub Actions wie beim Kalender. */
export default function GarminCard() {
  const g = useGarmin();
  const imported = useLiveQuery(loadImported, []);
  const [busy, setBusy] = useState(false);
  if (!g || !imported) return null;
  const today = garminDay(g, dateKey());
  const last = g.data?.days.filter((d) => d.sleepH != null || d.restingHr != null).at(-1);
  const open = openActivities(g, imported);
  const ready = !!g.data;
  return (
    <div className="card" id="garmin">
      <h2>Garmin Connect</h2>
      {ready ? <>
        <p className="small" style={{ marginTop: 0 }}>Verbunden. Daten von GitHub: {fmt(g.data!.createdAt)} · {g.data!.activities.length} Aktivitäten (21 Tage).</p>
        {(today ?? last) && <p className="small" style={{ margin: '0 0 6px' }}>{today ? 'Heute' : `Zuletzt (${new Date((last!.date) + 'T12:00').toLocaleDateString('de-DE')})`}: {[(today ?? last)!.sleepH != null && `Schlaf ${String((today ?? last)!.sleepH).replace('.', ',')} h`, (today ?? last)!.restingHr != null && `Ruhepuls ${(today ?? last)!.restingHr}`, (today ?? last)!.hrv != null && `HRV ${(today ?? last)!.hrv} ms`].filter(Boolean).join(' · ') || 'keine Werte'}</p>}
        {open.length > 0 && <Link className="btn block" style={{ marginBottom: 8 }} to="/training/log?focus=garmin">{open.length} neue Aktivität{open.length === 1 ? '' : 'en'} übernehmen</Link>}
        {g.data!.notes.length > 0 && <p className="small muted">{g.data!.notes.join(' ')}</p>}
      </> : (
        <>
          <p className="small" style={{ marginTop: 0 }}>Garmin bietet seit Oktober 2026 eine offizielle Schnittstelle für die eigenen Daten (Personal API). Einrichten, einmalig am PC:</p>
          <ol className="small" style={{ paddingLeft: 18, margin: '0 0 8px' }}>
            <li>In Garmin Connect (Browser) <a href="https://connect.garmin.com/app/settings/personalApiToken" target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>Einstellungen → Personal API</a> öffnen, „Create Key“, Laufzeit 1 Jahr wählen, Bedingungen lesen und den Schlüssel kopieren (er wird nur einmal angezeigt).</li>
            <li>Auf GitHub im Repository football-performance: Settings → Secrets and variables → Actions → „New repository secret“. Name: <code>GARMIN_PERSONAL_API_KEY</code>, Wert: der Schlüssel.</li>
            <li>Unter Actions „Deploy to GitHub Pages“ → „Run workflow“. Danach hier „Jetzt abrufen“.</li>
          </ol>
        </>
      )}
      <button className="btn block" disabled={busy} onClick={async () => { setBusy(true); try { await syncGarmin(); } finally { setBusy(false); } }}>{busy ? 'Lädt …' : 'Jetzt abrufen'}</button>
      {g.error && <div className="notice small error" style={{ marginTop: 8 }}>{g.error}</div>}
      {g.notSetUp && !g.error && <p className="small muted">Noch keine Garmin-Daten auf GitHub (zuletzt geprüft {fmt(g.lastAttempt)}).</p>}
      <p className="small muted" style={{ marginBottom: 0 }}>Abruf alle 2 Stunden über GitHub, verschlüsselt mit deinem Kalender-Passwort. Die App übernimmt Schlaf und Ruhepuls in den Check-in (du kannst sie ändern) und zeigt neue Aktivitäten zum Übernehmen. Der Schlüssel läuft nach höchstens 1 Jahr ab, Garmin schickt vorher eine E-Mail.</p>
    </div>
  );
}
