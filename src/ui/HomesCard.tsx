import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { Home, Homes } from '../engine/homes';
import { saveHomes, useHomes } from './useHomes';
import { useTrainingPrefs } from './useTrainingPrefs';

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const ORDER = [1, 2, 3, 4, 5, 6, 0];

/** Zwei Wohnorte mit eigenem Material und Wochentagen. Bleibt auf dem Gerät (und im eigenen Abgleich). */
export default function HomesCard() {
  const homes = useHomes();
  const prefs = useTrainingPrefs();
  const equipment = useLiveQuery(() => db.equipment.toArray(), []);
  if (homes === undefined || !equipment || !prefs) return null;
  const gear = equipment.filter((e) => !e.id.startsWith('boots_') && e.id !== 'bodyweight');
  const cur: Homes = homes ?? { enabled: false, list: [] };
  const enable = () => {
    const all = gear.filter((e) => e.available).map((e) => e.id);
    const list: Home[] = cur.list.length === 2 ? cur.list : [
      { id: 'a', name: 'Ort 1', days: [0, 1, 2], equipment: all, maxKg: prefs.maxKg },
      { id: 'b', name: 'Ort 2', days: [3, 4, 5, 6], equipment: all, maxKg: prefs.maxKg },
    ];
    saveHomes({ enabled: true, list });
  };
  const upd = (i: number, h: Partial<Home>) => saveHomes({ ...cur, list: cur.list.map((x, j) => (j === i ? { ...x, ...h } : x)) });
  const setDay = (i: number, wd: number) => saveHomes({ ...cur, list: cur.list.map((x, j) => ({ ...x, days: j === i ? [...new Set([...x.days, wd])] : x.days.filter((d) => d !== wd) })) });
  return (
    <div className="card" id="homes">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h2 style={{ margin: 0 }}>Zwei Wohnorte</h2>
        <button aria-label="Zwei Wohnorte" className={`switch ${cur.enabled ? 'on' : ''}`} onClick={() => (cur.enabled ? saveHomes({ ...cur, enabled: false }) : enable())} />
      </div>
      <p className="small muted">Wenn du an manchen Tagen woanders wohnst und dort anderes Material hast: Wochentage und Material je Ort eintragen. Wochenplaner und Tagesempfehlung nehmen dann nur Pläne, die dort gehen, sonst ein passendes Video aus deiner Playlist. Bleibt auf dem Gerät.</p>
      {cur.enabled && cur.list.map((h, i) => (
        <div key={h.id} className="notice" style={{ marginTop: 10 }}>
          <label>Name</label>
          <input value={h.name} onChange={(e) => upd(i, { name: e.target.value })} />
          <label>Tage (Training nach der Schule zählt)</label>
          <div className="chips" style={{ flexWrap: 'wrap' }}>{ORDER.map((wd) => <button key={wd} type="button" className={`chip ${h.days.includes(wd) ? 'on' : ''}`} onClick={() => setDay(i, wd)}>{WD[wd]}</button>)}</div>
          <label>Material dort</label>
          <div className="chips" style={{ flexWrap: 'wrap' }}>{gear.map((e) => {
            const on = h.equipment.includes(e.id);
            return <button key={e.id} type="button" className={`chip ${on ? 'on' : ''}`} onClick={() => upd(i, { equipment: on ? h.equipment.filter((x) => x !== e.id) : [...h.equipment, e.id] })}>{e.name}</button>;
          })}</div>
          {h.equipment.includes('dumbbells') && <><label>Schwerste Kurzhantel dort (kg)</label>
            <input type="number" inputMode="decimal" step="0.5" min={1} value={h.maxKg ?? ''} onChange={(e) => upd(i, { maxKg: Number(e.target.value) > 0 ? Number(e.target.value) : undefined })} /></>}
        </div>
      ))}
      {cur.enabled && <p className="small muted" style={{ marginBottom: 0 }}>Matte zählt nicht als Pflicht (Teppich oder Handtuch geht auch). Am Tag mit Vereinstraining gilt der Platz für Speed vor dem Training als vorhanden. Im Urlaubsmodus gilt das Urlaubs-Material.</p>}
    </div>
  );
}

