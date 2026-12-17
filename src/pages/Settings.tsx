import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { exportBackup, importBackup } from '../db/backup';
import { useState } from 'react';
import { HISTORY_OPTIONS } from '../engine/history';
import { setHistory, useHistory } from '../ui/useHistory';

export default function Settings() {
  const equipment = useLiveQuery(() => db.equipment.toArray());
  const profile = useLiveQuery(() => db.profile.get('me'));
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [msg, setMsg] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const history = useHistory();
  useLiveQuery(async () => setPersisted(navigator.storage?.persisted ? await navigator.storage.persisted() : null));
  return (
    <>
      <Link to="/settings/spielerplus" className="card" style={{ display: 'block' }}>
        <h2>SpielerPlus</h2><div className="row" style={{ justifyContent: 'space-between' }}><span>Kalender-Verbindung</span><span className="muted">›</span></div>
      </Link>
      {profile && (
        <div className="card">
          <h2>Athletenprofil</h2>
          <label>Name</label><input value={profile.name} onChange={(e) => db.profile.update('me', { name: e.target.value })} />
          <label>Spielniveau</label><input value={profile.level} onChange={(e) => db.profile.update('me', { level: e.target.value })} />
          <label>Position</label><input value={profile.position ?? ''} placeholder="z. B. Innenverteidiger" onChange={(e) => db.profile.update('me', { position: e.target.value })} />
        </div>
      )}
      {history && (
        <div className="card">
          <h2>Vorbelastungen</h2>
          <p className="small muted" style={{ marginTop: 0 }}>Frühere Beschwerden oder Verletzungen. Die Auswahl bleibt nur auf diesem Gerät und blendet passende Vorsichtshinweise bei Übungen und Plänen ein. Keine Diagnose.</p>
          <ul className="list">{HISTORY_OPTIONS.map((o) => {
            const on = history.includes(o.id);
            return <li key={o.id}><span>{o.label}</span>
              <button aria-label={`${o.label} früher`} className={`switch ${on ? 'on' : ''}`} onClick={() => setHistory(on ? history.filter((f) => f !== o.id) : [...history, o.id])} /></li>;
          })}</ul>
          {history.includes('ankle') && <Link to="/training/plan/ankle_stability" className="small" style={{ textDecoration: 'underline' }}>Empfohlen: Sprunggelenk-Stabilität (8 Wochen)</Link>}
        </div>
      )}
      <div className="card">
        <h2>Equipment</h2>
        <ul className="list">{equipment?.map((e) => (
          <li key={e.id}><span>{e.name}</span>
            <button aria-label={`${e.name} verfügbar`} className={`switch ${e.available ? 'on' : ''}`} onClick={() => db.equipment.update(e.id, { available: !e.available })} /></li>
        ))}</ul>
      </div>
      <div className="card">
        <h2>Daten & Datenschutz</h2>
        <p className="small muted">Alle Daten liegen nur lokal auf diesem Gerät. Es gibt keinen Server und kein Konto. Gesundheitsangaben (Check-ins, Vorbelastungen) verlassen das Gerät nur, wenn du selbst ein Backup exportierst.</p>
        <p className="small">Dauerhafter Speicher: {persisted === null ? 'unbekannt' : persisted ? <span className="pill ok">aktiv</span> : <span className="pill warn">nicht garantiert</span>}</p>
        {!persisted && <button className="btn block" onClick={async () => setPersisted(await navigator.storage?.persist?.())}>Dauerhaften Speicher anfordern</button>}
        <div className="grid2" style={{ marginTop: 12 }}>
          <button className="btn" onClick={exportBackup}>Backup exportieren</button>
          <label className="btn" style={{ display: 'grid', placeItems: 'center', margin: 0, color: 'var(--text)' }}>
            Backup laden<input type="file" accept="application/json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) { await importBackup(await f.text()); setMsg('Backup geladen.'); } }} />
          </label>
        </div>
        <button className="btn block" style={{ marginTop: 12 }} onClick={async () => {
          if (!confirmDel) { setConfirmDel(true); return; }
          await db.checkins.clear(); setConfirmDel(false); setMsg('Alle Check-ins gelöscht.');
        }}>{confirmDel ? 'Wirklich alle Check-ins löschen? Nochmal tippen' : 'Check-ins löschen'}</button>
        {msg && <p className="small">{msg}</p>}
      </div>
    </>
  );
}
