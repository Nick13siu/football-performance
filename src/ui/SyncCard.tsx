import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { loadSyncState, syncDevices } from '../db/deviceSync';

const fmt = (iso?: string) => iso ? new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–';

/** Laptop und iPhone abgleichen: verschlüsselter Stand in einem geheimen GitHub-Gist. */
export default function SyncCard() {
  const d = useLiveQuery(async () => ({ s: await loadSyncState(), token: !!(await db.settings.get('syncToken'))?.value, pass: !!(await db.settings.get('calendarPassphrase'))?.value }), []);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  if (!d) return null;
  const { s } = d;
  const ok = d.token && !!s.lastSync && !s.lastError;
  const run = async () => { setBusy(true); try { await syncDevices(); } finally { setBusy(false); } };
  return (
    <div className="card" id="sync">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2>Laptop und iPhone abgleichen</h2>
        <span className={`pill ${ok ? 'ok' : s.lastError && d.token ? 'danger' : ''}`}>{ok ? '✓ Aktiv' : s.lastError && d.token ? 'Fehler' : 'Aus'}</span>
      </div>
      {d.token ? <>
        <p className="small" style={{ marginTop: 0 }}>Letzter Abgleich: {fmt(s.lastSync)}{s.records ? ` · ${s.records} Einträge` : ''}{s.otherDevice ? ` · zuletzt dabei: ${s.otherDevice} (${fmt(s.otherAt)})` : ''}</p>
        <button className="btn primary block" disabled={busy} onClick={run}>{busy ? 'Gleicht ab …' : 'Jetzt abgleichen'}</button>
        <button className="linkbtn small" style={{ marginTop: 6 }} onClick={() => { if (window.confirm('Abgleich auf diesem Gerät ausschalten? Deine Daten bleiben erhalten.')) db.settings.delete('syncToken'); }}>Abgleich auf diesem Gerät ausschalten</button>
      </> : <>
        <p className="small" style={{ marginTop: 0 }}>Check-ins, Einheiten, Tests, Bewertungen, Rezepte und Einstellungen gleichen sich dann automatisch zwischen deinen Geräten ab. Einmal einrichten, am besten am Laptop:</p>
        <ol className="small" style={{ paddingLeft: 18, margin: '0 0 8px' }}>
          <li>Auf GitHub <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>neuen Fine-grained Token</a> anlegen. Name: ELEVENX Abgleich. Ablaufdatum: z. B. 1 Jahr.</li>
          <li>Repository access: „Public repositories“ lassen. Unter Permissions → Account → <b>Gists</b> „Read and write“ wählen. Sonst nichts.</li>
          <li>„Generate token“, den Token kopieren und unten einfügen. Auf dem iPhone denselben Token einfügen (z. B. per Notiz oder AirDrop übertragen und danach dort löschen).</li>
        </ol>
        {!d.pass && <div className="notice small" style={{ marginBottom: 8 }}>Auf diesem Gerät fehlt noch das Kalender-Passwort (Kalender → SpielerPlus). Der Abgleich verschlüsselt damit, es muss auf beiden Geräten gleich sein.</div>}
        <input value={token} placeholder="github_pat_…" autoComplete="off" onChange={(e) => setToken(e.target.value.trim())} />
        <button className="btn primary block" style={{ marginTop: 8 }} disabled={busy || token.length < 20} onClick={async () => { await db.settings.put({ key: 'syncToken', value: token }); setToken(''); await run(); }}>Speichern und abgleichen</button>
      </>}
      {s.lastError && d.token && <div className="notice small error" style={{ marginTop: 8 }}>{s.lastError}</div>}
      <p className="small muted" style={{ marginBottom: 0 }}>So funktioniert es: Die App legt in deinem GitHub-Konto einen geheimen Gist an. Darin liegt nur ein verschlüsselter Stand (AES mit deinem Kalender-Passwort), GitHub kann ihn nicht lesen. Abgleich beim Öffnen, beim Nach-unten-Ziehen und kurz nach jeder Änderung. Bei gleichzeitigen Änderungen gewinnt die neuere. Der Token bleibt nur auf dem Gerät und darf nur Gists ändern. Nicht abgeglichen: Kalender-Passwort, Push-Einstellungen und Garmin-Abruf (holt jedes Gerät selbst).</p>
    </div>
  );
}
