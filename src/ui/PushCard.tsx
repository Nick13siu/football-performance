import { useState } from 'react';
import { enablePush, isStandalone, pushSupported, testNotification } from './push';

/** Einstellungen → Erinnerungen per Push. */
export default function PushCard() {
  const [config, setConfig] = useState('');
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const ok = pushSupported();
  return (
    <div className="card">
      <h2>Erinnerungen (Push)</h2>
      <p className="small" style={{ marginTop: 0 }}>Täglich 8 Uhr Check-in, am Spieltag 9 Uhr Ablauf, etwa 1 Stunde nach Vereinstraining oder Spiel „Wie hart war es?“, am 1. des Monats Backup.</p>
      {!ok || !isStandalone()
        ? <div className="notice small">Push geht auf dem iPhone nur in der App auf dem Home-Bildschirm (ab iOS 16.4). Öffne ELEVENX über das Icon und komm hierher zurück.</div>
        : <>
            <button className="btn primary block" onClick={async () => { setErr(''); try { setConfig(await enablePush()); } catch (e) { setErr((e as Error).message); } }}>Push aktivieren</button>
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
