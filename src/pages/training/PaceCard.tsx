import { useState } from 'react';
import { fmtPace, fmtTime, parseTime, ZONE_LABEL, type Zone } from '../../engine/pace';
import { setPaceBase, usePace } from '../../ui/usePace';
import TimeInput from '../../ui/TimeInput';

const SHOW: { z: Zone; use: string }[] = [
  { z: 'E', use: 'Lockere Läufe, langer Lauf, Ein- und Auslaufen' },
  { z: 'HM', use: 'Halbmarathon-Renntempo' },
  { z: 'T', use: 'Tempodauerlauf, Schwellenabschnitte' },
  { z: 'I', use: '4 × 4 Minuten' },
  { z: 'R', use: 'Steigerungen, 15/15-Intervalle' },
];

export default function PaceCard() {
  const pace = usePace();
  const [km, setKm] = useState('');
  const [time, setTime] = useState('');
  const [label, setLabel] = useState('');
  const [err, setErr] = useState('');
  const [edit, setEdit] = useState(false);
  if (!pace) return null;
  const save = async () => {
    const meters = Math.round(Number(km.replace(',', '.')) * 1000);
    const seconds = parseTime(time);
    if (!meters || meters < 1500 || meters > 42195 || !seconds) { setErr('Bitte Strecke (1,5–42,2 km) und Zeit eingeben.'); return; }
    setErr(''); await setPaceBase({ meters, seconds, label: label.trim() }); setEdit(false);
  };
  return (
    <div className="card" id="pace">
      <h2>Deine Pace-Vorgaben</h2>
      {pace.zones && pace.base && !edit ? (
        <>
          <p className="small" style={{ marginTop: 0 }}>Basis: {pace.base.label ? `${pace.base.label}, ` : ''}{(pace.base.meters / 1000).toLocaleString('de-DE')} km in {fmtTime(pace.base.seconds)} ({fmtPace(pace.base.seconds / (pace.base.meters / 1000))} /km). Gleichwertige HM-Zeit laut Modell: {fmtTime(pace.zones.hmTime)}.</p>
          <ul className="list small">{SHOW.map(({ z, use }) => {
            const r = pace.zones!.zones[z]!;
            return <li key={z}><span><b>{ZONE_LABEL[z]}</b><br /><span className="muted">{use}</span></span><b style={{ whiteSpace: 'nowrap' }}>{fmtPace(r[0])}–{fmtPace(r[1])} /km</b></li>;
          })}</ul>
          <p className="small muted">Modellwerte nach den Daniels-Gilbert-Gleichungen. Auf Strecken mit Höhenmetern ist dein Flachtempo eher etwas schneller. Wenn sich ein Tempo deutlich zu leicht oder zu schwer anfühlt, gilt das Gefühl. Wiederhole die Basis nach jedem neuen Wettkampf.</p>
          <button className="btn" onClick={() => { setKm(String(pace.base!.meters / 1000).replace('.', ',')); setTime(fmtTime(pace.base!.seconds)); setLabel(pace.base!.label); setEdit(true); }}>Basis ändern</button>
        </>
      ) : (
        <>
          <p className="small" style={{ marginTop: 0 }}>Trage einen Lauf ein, bei dem du alles gegeben hast. Daraus berechnet die App deine Tempos für alle Laufeinheiten.</p>
          <div className="grid2">
            <label className="small" style={{ gridColumn: '1 / -1' }}>Strecke (km)<input inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} placeholder="z. B. 10" /></label>
          </div>
          <label className="small">Zeit</label>
          <TimeInput key={edit ? 'e' : 'n'} value={time} onChange={setTime} label="Zeit" />
          <label className="small">Name (optional)<input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="z. B. Stadtlauf" /></label>
          {err && <div className="notice error small">{err}</div>}
          <div className="row" style={{ marginTop: 8 }}><button className="btn primary" onClick={save}>Speichern</button>{edit && <button className="btn" onClick={() => setEdit(false)}>Abbrechen</button>}</div>
        </>
      )}
    </div>
  );
}
