import { useEffect, useState } from 'react';
import { enablePush, isStandalone, pushStatus, pushSupported, testNotification } from './push';

/** Einstellungen → Erinnerungen per Push. */
export default function PushCard() {
  const [config, setConfig] = useState('');
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<Awaited<ReturnType<typeof pushStatus>> | null>(null);
  const [busy, setBusy] = useState(false);
  const ok = pushSupported();
  useEffect(() => { if (ok) pushStatus().then(setStatus); }, [ok]);
  const active = status?.permission === 'granted' && status.subscribed;
  return (
    <div className="card">
      <h2>Erinnerungen (Push)</h2>
      <p className="small" style={{ marginTop: 0 }}>Täglich 8 Uhr Check-in, am Spieltag 9 Uhr Ablauf, etwa 1 Stunde nach Vereinstraining oder Spiel „Wie hart war es?“, am 1. des Monats Backup.</p>
      {!ok || !isStandalone()
        ? <div className="notice small">Push geht auf dem iPhone nur in der App auf dem Home-Bildschirm (ab iOS 16.4). Öffne ELEVENX über das Icon und komm hierher zurück.</div>
        : <>
            {active && <div className="notice ok small" style={{ marginBottom: 8 }}>✓ Push ist auf diesem iPhone aktiv{status?.enabledAt ? ` (seit ${new Date(status.enabledAt).toLocaleDateString('de-DE')})` : ''}. Damit die Erinnerungen kommen, muss der Text einmal als GitHub-Secret PUSH_CONFIG gespeichert sein.</div>}
            <button className={`btn block ${active ? '' : 'primary'}`} disabled={busy} onClick={async () => { setErr(''); setBusy(true); try { setConfig(await enablePush()); setStatus(await pushStatus()); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } }}>{busy ? 'Wird verbunden …' : active ? 'Schlüssel-Text erneut anzeigen' : 'Push aktivieren'}</button>
            {active && !config && <button className="btn block" style={{ marginTop: 8 }} onClick={testNotification}>Test-Mitteilung</button>}
            {err && <div className="notice error small" style={{ marginTop: 8 }}>{err}</div>}
            {config && <>
              <ol className="small" style={{ paddingLeft: 18 }}>
                <li>Unten auf „Kopieren“ tippen.</li>
                <li>GitHub öffnen: dein Repo football-performance → Settings → Secrets and variables → Actions → New repository secret.</li>
                <li>Name: <b>PUSH_CONFIG</b>, Wert einfügen, speichern.</li>
              </ol>
              <textarea readOnly rows={4} value={config} style={{ fontSize: 11 }} />
              <div className="grid2" style={{ marginTop: 8 }}>
                <button className="btn" onClick={async () => { await navigator.clipboard.writeText(config); setCopied(true); }}>{copied ? 'Kopiert ✓' : 'Kopieren'}</button>
                <button className="btn" onClick={testNotification}>Test-Mitteilung</button>
              </div>
            </>}
          </>}
      <p className="small muted" style={{ marginBottom: 0 }}>Der Text ist dein persönlicher Schlüssel für Mitteilungen: nur als GitHub-Secret speichern, nirgends sonst teilen. Die Erinnerungen sendet der GitHub-Workflow „Erinnerungen“ stündlich; GitHub kann geplante Läufe verzögern. Gesundheitsdaten verlassen dabei nie dein Gerät.</p>
    </div>
  );
}
