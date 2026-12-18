import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { yearSummary } from '../engine/summary';

/** Jahresbilanz: was du dieses Jahr geschafft hast. */
export default function Summary() {
  const [year, setYear] = useState(new Date().getFullYear());
  const s = useLiveQuery(async () => yearSummary(year, { workouts: await db.workouts.toArray(), setLogs: await db.setLogs.toArray(), teamLoads: await db.teamLoads.toArray(), checkins: await db.checkins.toArray() }), [year]);
  if (!s) return null;
  const n = (x: number) => x.toLocaleString('de-DE');
  const tiles: [string, string][] = [
    ['Zusatzeinheiten', n(s.workouts)], ['Minuten Zusatztraining', n(s.minutes)], ['Laufkilometer', n(s.km)], ['Bewegte kg (Gewicht × Wdh.)', n(s.tonnage)],
    ['Vereinstrainings (bewertet)', n(s.trainings)], ['Spiele (bewertet)', n(s.matches)], ['Spielminuten', n(s.matchMinutes)],
    ['Check-ins', n(s.checkins)], ['Längste Check-in-Serie (Tage)', n(s.checkinStreak)], ['Krankheitstage (laut Check-in)', n(s.sickDays)],
  ];
  return (
    <>
      <div className="card">
        <h2>Bilanz {year}</h2>
        <div className="seg">{[year - 1, year, year + 1].filter((y) => y <= new Date().getFullYear() + 1).map((y) => <button key={y} className={y === year ? 'active' : ''} onClick={() => setYear(y)}>{y}</button>)}</div>
        <p className="small muted" style={{ marginBottom: 0 }}>Aus deinen Einträgen auf diesem Gerät. Was nicht eingetragen ist, fehlt hier.</p>
      </div>
      <div className="grid2">{tiles.map(([k, v]) => <div key={k} className="card"><div className="big">{v}</div><div className="small muted">{k}</div></div>)}</div>
    </>
  );
}
