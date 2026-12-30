import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { deviceName, loadSyncState } from '../db/deviceSync';
import { refreshCalendars, syncNow, useLiveSync } from '../db/autoSync';
import { makeSetupCode, readSetupCode } from '../db/setupCode';

const fmt = (iso?: string) => iso ? new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–';

/** iPhone, iPad und Laptop abgleichen: verschlüsselter Stand in einem geheimen GitHub-Gist. */
export default function SyncCard() {
  const d = useLiveQuery(async () => ({ s: await loadSyncState(), token: (await db.settings.get('syncToken'))?.value as string | undefined, pass: (await db.settings.get('calendarPassphrase'))?.value as string | undefined }), []);
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<'ok' | 'manual' | null>(null);
  const [code, setCode] = useState('');
  const live = useLiveSync();
  if (!d) return null;
  const { s } = d;
  const ok = d.token && !!s.lastSync && !s.lastError;
  const run = async () => { setBusy(true); try { await syncNow(); } finally { setBusy(false); } };
  const setup = readSetupCode(token);
  const connect = async () => {
    // Verbindungscode vom anderen Gerät oder ein neuer Token
    if (setup) await db.settings.put({ key: 'calendarPassphrase', value: setup.pass });
    await db.settings.put({ key: 'syncToken', value: setup?.token ?? token });
    setToken('');
    await run();
    // Termine brauchen das Passwort; danach passen auch Bewertungen und Absagen zu ihren Terminen.
    await refreshCalendars(0); await syncNow();
  };
  const share = async () => {
    const c = makeSetupCode({ token: d.token!, pass: d.pass! }); // ohne await davor: Safari erlaubt Kopieren nur direkt nach dem Tippen
    try { await navigator.clipboard.writeText(c); setCopied('ok'); } catch { setCode(c); setCopied('manual'); }
  };
  return (
    <div className="card" id="sync">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2>Geräte abgleichen</h2>
        <span className={`pill ${ok ? 'ok' : s.lastError && d.token ? 'danger' : ''}`}>{ok ? '✓ Aktiv' : s.lastError && d.token ? 'Fehler' : 'Aus'}</span>
      </div>
      {d.token ? <>
        <p className="small" style={{ marginTop: 0 }}>{deviceName()} · letzter Abgleich: {fmt(live.at ? new Date(live.at).toISOString() : s.lastSync)}{s.records ? ` · ${s.records} Einträge` : ''}{s.otherDevice ? ` · zuletzt dabei: ${s.otherDevice} (${fmt(s.otherAt)})` : ''}</p>
        <button className="btn primary block" disabled={busy} onClick={run}>{busy ? 'Gleicht ab …' : 'Jetzt abgleichen'}</button>
        {d.pass && <button className="btn block" style={{ marginTop: 8 }} onClick={share}>{copied === 'ok' ? '✓ Code kopiert' : 'Weiteres Gerät verbinden'}</button>}
        {copied && <div className="notice small" style={{ marginTop: 8 }}>Auf dem anderen Gerät ELEVENX öffnen → Einstellungen → „Geräte abgleichen“ → Code einfügen. Der Code enthält deine Zugangsdaten: niemandem schicken.
          {copied === 'manual' && <textarea readOnly rows={3} value={code} style={{ marginTop: 8, fontSize: 12 }} onFocus={(e) => e.target.select()} />}</div>}
        <button className="linkbtn small" style={{ marginTop: 10 }} onClick={() => { if (window.confirm('Abgleich auf diesem Gerät ausschalten? Deine Daten bleiben erhalten.')) db.settings.delete('syncToken'); }}>Abgleich auf diesem Gerät ausschalten</button>
      </> : <>
        <p className="small" style={{ marginTop: 0 }}><b>Läuft der Abgleich schon auf einem anderen Gerät?</b> Dort auf „Weiteres Gerät verbinden“ tippen und den Code hier einfügen.</p>
        <details className="small" style={{ marginBottom: 8 }}><summary className="muted">Erstes Gerät: Token anlegen ▾</summary>
        <ol style={{ paddingLeft: 18, margin: '6px 0 0' }}>
          <li>Auf GitHub <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>neuen Fine-grained Token</a> anlegen. Name: ELEVENX Abgleich. Ablaufdatum: z. B. 1 Jahr.</li>
          <li>Repository access: „Public repositories“ lassen. Unter Permissions → Account → <b>Gists</b> „Read and write“ wählen. Sonst nichts.</li>
          <li>„Generate token“, kopieren und unten einfügen.</li>
        </ol></details>
        {!d.pass && token.length >= 20 && !setup && <div className="notice small" style={{ marginBottom: 8 }}>Für einen Token fehlt hier noch das Kalender-Passwort (Kalender → SpielerPlus). Der Abgleich verschlüsselt damit. Mit dem Code vom anderen Gerät brauchst du es nicht.</div>}
        <input value={token} placeholder="Code oder Token einfügen" aria-label="Code oder Token" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} onChange={(e) => setToken(e.target.value.trim())} />
        <button className="btn primary block" style={{ marginTop: 8 }} disabled={busy || token.length < 20 || (token.startsWith('ELEVENX') && !setup)} onClick={connect}>{busy ? 'Verbindet …' : 'Verbinden'}</button>
      </>}
      {s.lastError && d.token && <div className="notice small error" style={{ marginTop: 8 }}>{s.lastError}</div>}
    </div>
  );
}
