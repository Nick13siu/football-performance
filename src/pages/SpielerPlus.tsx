import { calendarAgeHours, STALE_HOURS } from '../ui/useFeed';
import ClubBreakCard from '../ui/ClubBreakCard';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { importIcsFile, syncSpielerPlus, type SyncResult } from '../calendar/sync';
import { useCalendar } from '../ui/useCalendar';
import { fmtDateTime } from '../ui/format';

export default function SpielerPlus() {
  const status = useLiveQuery(() => db.syncStatus.get('spielerplus'));
  const team = useLiveQuery(async () => ((await db.settings.get('teamName'))?.value as string) ?? '');
  const pass = useLiveQuery(async () => ((await db.settings.get('calendarPassphrase'))?.value as string) ?? '');
  const [passInput, setPassInput] = useState('');
  const proxy = useLiveQuery(async () => ((await db.settings.get('icsProxy'))?.value as string) ?? '');
  const cal = useCalendar();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string>('');
  const report = (r: SyncResult) => setResult(`${r.added} neu, ${r.updated} geändert, ${r.removed} entfernt, ${r.unchanged} unverändert.`);
  if (!status) return null;
  const connected = !!status.lastSuccess && !status.lastError;
  const configured = !!status.url || !!pass;
  const run = async () => { setBusy(true); setResult(''); try { report(await syncSpielerPlus()); } catch { /* Fehler steht im Status */ } finally { setBusy(false); } };
  return (
    <>
      <div className="card">
        <h2>Status</h2>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span>{configured ? (connected ? 'Verbunden' : status.lastError ? 'Fehler' : 'Noch nicht abgerufen') : 'Nicht eingerichtet'}</span>
          <span className={`pill ${connected ? 'ok' : status.lastError ? 'danger' : ''}`}>{connected ? 'OK' : status.lastError ? 'Fehler' : '–'}</span>
        </div>
        {(calendarAgeHours(status.dataTime) ?? 0) >= STALE_HOURS && <div className="notice small" style={{ margin: '8px 0' }}><b>Daten sind älter als {STALE_HOURS} Stunden.</b> Der Abruf bei GitHub läuft alle 2 Stunden. <details><summary>Was tun?</summary>GitHub schaltet zeitgesteuerte Abläufe in öffentlichen Repos nach 60 Tagen ohne Aktivität ab. Dann im Repo unter Actions → „Deploy to GitHub Pages“ auf „Enable workflow“ tippen oder einmal etwas ändern.</details></div>}
        <ul className="list small">
          <li><span className="muted">Letzte Aktualisierung</span><span>{status.lastSuccess ? fmtDateTime(status.lastSuccess) : '–'}</span></li>
          {status.dataTime && <li><span className="muted">Daten von SpielerPlus geholt</span><span>{fmtDateTime(status.dataTime)}</span></li>}
          <li><span className="muted">Importierte Termine</span><span>{cal ? cal.events.filter((e) => e.source !== 'manual' && !e.cancelled).length : status.importedCount}</span></li>
          <li><span className="muted">Nächstes Training</span><span>{cal?.ctx.nextTraining ? fmtDateTime(cal.ctx.nextTraining.start) : '–'}</span></li>
          <li><span className="muted">Nächstes Spiel</span><span>{cal?.ctx.nextMatch ? fmtDateTime(cal.ctx.nextMatch.start) : '–'}</span></li>
        </ul>
        {status.lastError && <div className="notice error">{status.lastError}</div>}
        {result && <div className="notice" style={{ marginTop: 8 }}>{result}</div>}
        <button className="btn primary block" style={{ marginTop: 12 }} disabled={busy || !configured} onClick={run}>{busy ? 'Aktualisiere…' : 'Jetzt aktualisieren'}</button>
      </div>
      <div className="card">
        <h2>Weg über GitHub (empfohlen)</h2>
        <p className="small muted">SpielerPlus blockiert den direkten Abruf im Browser. GitHub holt den Kalender deshalb regelmäßig ab und legt ihn verschlüsselt neben die App. Nur mit deinem Passwort lässt er sich lesen.</p>
        {pass ? (
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="pill ok">Passwort gespeichert</span>
            <button className="btn" onClick={() => db.settings.delete('calendarPassphrase')}>Entfernen</button>
          </div>
        ) : (
          <>
            <label>Kalender-Passwort (wie im GitHub-Secret CALENDAR_PASSPHRASE)</label>
            <input type="password" autoComplete="off" value={passInput} onChange={(e) => setPassInput(e.target.value)} />
            <button className="btn primary block" style={{ marginTop: 12 }} disabled={passInput.length < 12} onClick={async () => { await db.settings.put({ key: 'calendarPassphrase', value: passInput }); setPassInput(''); run(); }}>Speichern und abrufen</button>
            {passInput.length > 0 && passInput.length < 12 && <p className="small muted">Mindestens 12 Zeichen.</p>}
          </>
        )}
        <label>Dein Teamname im Kalender (für Heim/Auswärts)</label>
        <input value={team ?? ''} placeholder="z. B. FC Heim" onChange={(e) => db.settings.put({ key: 'teamName', value: e.target.value })} />
      </div>
      <div className="card">
        <h2>Direkter Abruf (nur mit Proxy)</h2>
        <p className="small muted">Wird nur genutzt, wenn kein GitHub-Passwort gespeichert ist. Ohne eigenen Proxy blockiert der Browser diesen Abruf.</p>
        <input type="url" placeholder="webcal://…" value={status.url ?? ''} onChange={(e) => db.syncStatus.update('spielerplus', { url: e.target.value })} />
      </div>
      <div className="card">
        <h2>Alternative: ICS-Datei</h2>
        <p className="small muted">Falls kein Abo-Link verfügbar ist oder der Abruf blockiert wird: Kalenderdatei (.ics) importieren. Erneuter Import aktualisiert statt zu duplizieren.</p>
        <label className="btn block" style={{ display: 'grid', placeItems: 'center', color: 'var(--text)' }}>
          ICS-Datei wählen<input type="file" accept=".ics,text/calendar" hidden onChange={async (e) => {
            const f = e.target.files?.[0]; if (!f) return;
            try { report(await importIcsFile(await f.text())); } catch (err) { setResult(`Import fehlgeschlagen: ${(err as Error).message}`); }
          }} />
        </label>
      </div>
      <details className="card">
        <summary className="small muted">Erweitert: eigener Proxy</summary>
        <p className="small muted">Nur nötig, wenn der Browser den Abruf blockiert. Präfix, an das die URL kodiert angehängt wird. Nur einen selbst betriebenen Dienst verwenden.</p>
        <input value={proxy ?? ''} placeholder="https://mein-worker.example/?url=" onChange={(e) => db.settings.put({ key: 'icsProxy', value: e.target.value })} />
      </details>
      <ClubBreakCard />
    </>
  );
}
