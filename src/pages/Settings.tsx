import { refreshEverything } from '../ui/PullToRefresh';
import { Link } from 'react-router-dom';
import { setPrefs, useTrainingPrefs } from '../ui/useTrainingPrefs';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { exportBackup, importBackup } from '../db/backup';
import { useState } from 'react';
import { saveVacation, useVacation, VACATION_EQUIPMENT, isVacationActive } from '../ui/useVacation';
import PushCard from '../ui/PushCard';
import { HISTORY_OPTIONS } from '../engine/history';
import { setHistory, setHistoryAlways, useHistory, useHistoryAlways } from '../ui/useHistory';
import { APP_VERSION, BUILT_AT, hardReload } from '../ui/UpdateBanner';
import GarminCard from '../ui/GarminCard';
import SyncCard from '../ui/SyncCard';

export default function Settings() {
  const equipment = useLiveQuery(() => db.equipment.toArray());
  const profile = useLiveQuery(() => db.profile.get('me'));
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [msg, setMsg] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const history = useHistory();
  const historyAlways = useHistoryAlways();
  const prefs = useTrainingPrefs();
  useLiveQuery(async () => setPersisted(navigator.storage?.persisted ? await navigator.storage.persisted() : null));
  return (
    <>
      <Link to="/settings/spielerplus" className="card" style={{ display: 'block' }}>
        <h2>SpielerPlus</h2><div className="row" style={{ justifyContent: 'space-between' }}><span>Kalender-Verbindung</span><span className="muted">›</span></div>
      </Link>
      {profile && (
        <div className="card" id="profile">
          <h2>Athletenprofil</h2>
          <label>Name</label><input value={profile.name} onChange={(e) => db.profile.update('me', { name: e.target.value })} />
          <label>Spielniveau</label><input value={profile.level} onChange={(e) => db.profile.update('me', { level: e.target.value })} />
          <label>Position</label><input value={profile.position ?? ''} placeholder="z. B. Innenverteidiger" onChange={(e) => db.profile.update('me', { position: e.target.value })} />
          <div className="grid2">
            <div><label>Körpergewicht (kg)</label><input type="number" inputMode="decimal" value={profile.bodyWeightKg ?? ''} onChange={(e) => db.profile.update('me', { bodyWeightKg: e.target.value ? Number(e.target.value) : undefined })} /></div>
            <div><label>Größe (cm)</label><input type="number" inputMode="numeric" value={profile.heightCm ?? ''} onChange={(e) => db.profile.update('me', { heightCm: e.target.value ? Number(e.target.value) : undefined })} /></div>
          </div>
          <p className="small muted" style={{ marginBottom: 0 }}>Gewicht nutzt die App für Gramm- und Milliliter-Angaben (Spieltag). Bleibt auf dem Gerät.</p>
        </div>
      )}
      {prefs && (
        <div className="card">
          <h2>Training</h2>
          <div className="grid2">
            <div><label>Zusatzeinheiten pro Woche</label><input type="number" inputMode="numeric" min={0} max={5} value={prefs.extraPerWeek} onChange={(e) => setPrefs({ extraPerWeek: Math.max(0, Math.min(5, Number(e.target.value) || 0)) })} /></div>
            <div><label>Läufe pro Woche</label><input type="number" inputMode="numeric" min={0} max={4} value={prefs.runsPerWeek} onChange={(e) => setPrefs({ runsPerWeek: Math.max(0, Math.min(4, Number(e.target.value) || 0)) })} /></div>
          </div>
          <div className="grid2">
            <div><label>Gewichtssprung je Hantel (kg)</label>
              <input type="number" inputMode="decimal" step="0.5" min={0.5} value={prefs.stepKg} onChange={(e) => setPrefs({ stepKg: Number(e.target.value) > 0 ? Number(e.target.value) : 2 })} /></div>
            <div><label>Schwerste Hantel (kg)</label>
              <input type="number" inputMode="decimal" step="0.5" min={1} value={prefs.maxKg} onChange={(e) => setPrefs({ maxKg: Number(e.target.value) > 0 ? Number(e.target.value) : 13 })} /></div>
          </div>
          <p className="small muted" style={{ marginBottom: 0 }}>Die Wochenplanung verteilt so viele Einheiten um Vereinstraining und Spiel. Die Werte passen zur Trainingsphase unter <Link to="/progress" style={{ textDecoration: 'underline' }}>Tests &amp; Ziele</Link>. Der Gewichtssprung bestimmt, um wie viel die App das Hantelgewicht erhöht. Über der schwersten Hantel schlägt sie mehr Wiederholungen, einen Satz mehr oder langsameres Tempo vor.</p>
        </div>
      )}
      <VacationCard />
      <PushCard />
      {history && (
        <div className="card">
          <h2>Vorbelastungen</h2>
          <p className="small muted" style={{ marginTop: 0 }}>Frühere Beschwerden oder Verletzungen, im Hintergrund gemerkt. Hinweise bei Übungen und Plänen erscheinen nur, wenn du im Check-in der letzten 7 Tage wieder Beschwerden im selben Bereich meldest. Bleibt nur auf diesem Gerät. Keine Diagnose.</p>
          <ul className="list">{HISTORY_OPTIONS.map((o) => {
            const on = history.includes(o.id);
            return <li key={o.id}><span>{o.label}</span>
              <button aria-label={`${o.label} früher`} className={`switch ${on ? 'on' : ''}`} onClick={() => setHistory(on ? history.filter((f) => f !== o.id) : [...history, o.id])} /></li>;
          })}</ul>
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 8 }}><span className="small">Hinweise immer anzeigen</span>
            <button aria-label="Hinweise immer anzeigen" className={`switch ${historyAlways ? 'on' : ''}`} onClick={() => setHistoryAlways(!historyAlways)} /></div>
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
      <Link className="btn block" style={{ marginBottom: 12 }} to="/guide">Anleitung: So nutzt du ELEVENX</Link>
      <Link className="btn block" style={{ marginBottom: 12 }} to="/features">Funktionsübersicht</Link>
      <button className="btn block" style={{ marginBottom: 12 }} onClick={() => { setMsg('Aktualisiere …'); refreshEverything(); }}>Jetzt aktualisieren (Termine und App-Version)</button>
      <p id="version" className="small muted" style={{ margin: '-4px 0 12px', textAlign: 'center' }}>Version {APP_VERSION} · gebaut {new Date(BUILT_AT).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })} · <button className="linkbtn small" onClick={() => { if (window.confirm('App-Cache leeren und neu laden? Deine Daten bleiben erhalten.')) hardReload(); }}>Hängt an alter Version? Cache leeren</button></p>
      <SyncCard />
      <GarminCard />
      <div className="card" id="data">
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

function VacationCard() {
  const v = useVacation();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [eq, setEq] = useState<string[]>(['band', 'mat']);
  const [ski, setSki] = useState(false);
  if (v === undefined) return null;
  const toggle = (id: string) => setEq(eq.includes(id) ? eq.filter((x) => x !== id) : [...eq, id]);
  const fmt = (d: string) => new Date(d + 'T12:00').toLocaleDateString('de-DE');
  return (
    <div className="card">
      <h2>Urlaubsmodus</h2>
      {v ? (
        <>
          <p className="small" style={{ marginTop: 0 }}>{isVacationActive(v) ? 'Aktiv' : 'Geplant'}: {fmt(v.from)} bis {fmt(v.to)}. Equipment: Körpergewicht{v.equipment.length ? `, ${v.equipment.map((id) => VACATION_EQUIPMENT.find((e) => e.id === id)?.label ?? id).join(', ')}` : ''}.{v.ski ? ' Skiurlaub: Skitage zählen als starke Beinbelastung, Zusatzeinheiten nur Oberkörper, Core und Mobility.' : ''}</p>
          <button className="btn block" onClick={() => saveVacation(null)}>Urlaubsmodus beenden</button>
        </>
      ) : (
        <>
          <div className="grid2">
            <div><label>Von</label><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div><label>Bis</label><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          </div>
          <label>Was hast du dabei? (Körpergewicht und Laufen gehen immer)</label>
          <div className="chips" style={{ flexWrap: 'wrap' }}>{VACATION_EQUIPMENT.map((e) => <button key={e.id} className={`chip ${eq.includes(e.id) ? 'on' : ''}`} onClick={() => toggle(e.id)}>{e.label}</button>)}</div>
          <label className="row" style={{ gap: 8, color: 'var(--text)' }}><input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={ski} onChange={(e) => setSki(e.target.checked)} />Skiurlaub (Skitage zählen als starke Beinbelastung)</label>
          <button className="btn primary block" style={{ marginTop: 10 }} disabled={!from || !to || to < from} onClick={() => saveVacation({ from, to, equipment: eq, ski })}>Urlaubsmodus speichern</button>
        </>
      )}
      <p className="small muted" style={{ marginBottom: 0 }}>Im Urlaub schlägt die App nur Pläne vor, die mit diesem Equipment gehen, stellt die Phase auf Pause (wenn sie automatisch ist) und fragt nicht nach Vereinsterminen. Push-Erinnerungen kommen weiter; die kannst du in den iPhone-Einstellungen kurz ausschalten.</p>
    </div>
  );
}
