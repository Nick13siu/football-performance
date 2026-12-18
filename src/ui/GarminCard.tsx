import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { dateKey } from '../engine/readiness';
import type { GarminDay } from '../garmin/extract';
import { garminDay, loadImported, openActivities, syncGarmin, useGarmin } from '../garmin/sync';

const fmt = (iso?: string) => iso ? new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–';

/** Tageswerte der letzten 7 Tage als kleine Tabelle. */
export function GarminDays({ days }: { days: GarminDay[] }) {
  const last = days.slice(-7).reverse();
  if (!last.length) return null;
  return (
    <table className="small" style={{ width: '100%', borderCollapse: 'collapse', marginTop: 6 }}>
      <thead><tr className="muted"><th style={{ textAlign: 'left', fontWeight: 500 }}>Tag</th><th style={{ textAlign: 'right', fontWeight: 500 }}>Ruhepuls</th><th style={{ textAlign: 'right', fontWeight: 500 }}>Schlaf</th><th style={{ textAlign: 'right', fontWeight: 500 }}>HRV</th></tr></thead>
      <tbody>{last.map((d) => <tr key={d.date}><td>{new Date(d.date + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}</td><td style={{ textAlign: 'right' }}>{d.restingHr ?? '–'}</td><td style={{ textAlign: 'right' }}>{d.sleepH != null ? `${String(d.sleepH).replace('.', ',')} h` : '–'}</td><td style={{ textAlign: 'right' }}>{d.hrv != null ? `${d.hrv} ms` : '–'}</td></tr>)}</tbody>
    </table>
  );
}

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
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2>Garmin Connect</h2>
        <span className={`pill ${ready && !g.error ? 'ok' : g.error ? 'danger' : ''}`}>{ready && !g.error ? '✓ Gekoppelt' : g.error ? 'Fehler' : 'Nicht gekoppelt'}</span>
      </div>
      {ready ? <>
        <p className="small" style={{ marginTop: 0 }}>Zuletzt von Garmin geholt: {fmt(g.data!.createdAt)} · in der App aktualisiert: {fmt(g.lastSuccess)}.</p>
        {(today ?? last) && <p className="small" style={{ margin: '0 0 6px' }}>{today ? 'Heute' : `Zuletzt (${new Date((last!.date) + 'T12:00').toLocaleDateString('de-DE')})`}: {[(today ?? last)!.sleepH != null && `Schlaf ${String((today ?? last)!.sleepH).replace('.', ',')} h`, (today ?? last)!.restingHr != null && `Ruhepuls ${(today ?? last)!.restingHr}`, (today ?? last)!.hrv != null && `HRV ${(today ?? last)!.hrv} ms`].filter(Boolean).join(' · ') || 'keine Werte'}</p>}
        {open.length > 0 && <Link className="btn block" style={{ marginBottom: 8 }} to="/training/log?focus=garmin">{open.length} neue Aktivität{open.length === 1 ? '' : 'en'} übernehmen</Link>}
        <GarminDays days={g.data!.days} />
        {g.data!.activities.length > 0 && <>
          <div className="small" style={{ fontWeight: 600, margin: '10px 0 4px' }}>Letzte Aktivitäten</div>
          <ul className="list">{g.data!.activities.slice(0, 5).map((a) => <li key={a.id} className="small"><span style={{ flex: 1 }}>{a.name}<br /><span className="muted">{new Date(a.start).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })} · {a.minutes} Min{a.km ? ` · ${String(a.km).replace('.', ',')} km` : ''}</span></span>{imported.has(a.id) && <span className="pill">erledigt</span>}</li>)}</ul>
        </>}
        <p className="small muted">Wo die Werte in der App stehen: Ruhepuls und Schlaf im Check-in (vorbelegt) und unter Gesundheit, Aktivitäten unter Training → Nachtragen („Neu von Garmin“) und in der Glocke. Schlaf und HRV liefert Garmin nur, wenn du die Uhr nachts trägst.</p>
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
