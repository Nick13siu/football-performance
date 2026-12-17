import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { EvidenceBadge } from '../ui/bits';
import { useCalendar } from '../ui/useCalendar';

const GROUPS: { title: string; ids: string[] }[] = [
  { title: 'Blackroll und Ball', ids: ['roll_calves', 'roll_hamstrings', 'roll_quads', 'roll_glutes_ball', 'roll_upper_back'] },
  { title: 'Mobility und Dehnen', ids: ['worlds_greatest_stretch', 'hip_90_90', 'hip_flexor_stretch', 'ankle_rocker'] },
  { title: 'Massagepistole', ids: ['massage_gun'] },
];

export default function Mobility() {
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const plans = useLiveQuery(() => db.plans.bulkGet(['regen_roll', 'mobility_flow', 'ankle_stability', 'foot_ankle']));
  const cal = useCalendar();
  if (!exercises || !plans) return null;
  const tag = cal?.ctx.matchdayTag;
  const tip = tag === 'MD+1' ? 'Gestern war Spiel: heute lockeres Rollen und Mobility statt hartem Training.'
    : tag === 'MD' ? 'Spieltag: kurz Mobility im Aufwärmen (z. B. World’s Greatest Stretch), ausgiebiges Rollen lieber nach dem Spiel.'
    : 'Nach dem Training: 10–15 Min Rollen. An freien Tagen: Mobility-Routine.';
  return (
    <>
      <div className="card">
        <h2>Heute</h2>
        {tag && <span className="pill accent">{tag}</span>}
        <p className="small" style={{ marginBottom: 0 }}>{tip}</p>
      </div>
      {plans.filter(Boolean).map((p) => (
        <Link key={p!.id} to={`/training/plan/${p!.id}`} className="card" style={{ display: 'block' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><b>{p!.name}</b><span className="muted">›</span></div>
          <p className="small muted" style={{ margin: '6px 0 0' }}>{p!.goal}</p>
        </Link>
      ))}
      {GROUPS.map((g) => (
        <div className="card" key={g.title}>
          <h2>{g.title}</h2>
          <ul className="list">{g.ids.map((id) => exercises.find((e) => e.id === id)).filter(Boolean).map((e) => (
            <li key={e!.id}><Link to={`/training/exercise/${e!.id}`} style={{ flex: 1 }}><b className="small">{e!.name}</b><div className="small muted">{Object.values(e!.methods)[0]?.reps}</div></Link><EvidenceBadge e={e!.evidence} /></li>
          ))}</ul>
        </div>
      ))}
      <div className="card small">
        <h2>Was die Forschung sagt</h2>
        <p style={{ marginTop: 0 }}><b>Blackroll:</b> Eine Meta-Analyse (Wiewelhove 2019) fand nach dem Rollen etwas weniger Muskelschmerz-Empfinden (ca. 6 %) und vor der Belastung etwas mehr Beweglichkeit (ca. 4 %). Die Autoren bewerten die Effekte als eher klein.</p>
        <p><b>Massagepistole:</b> Konnte ich nicht prüfen. Für die App wurde keine Studie dazu ausgewertet, deshalb gibt es nur Sicherheitsregeln, keine Wirkversprechen.</p>
        <p style={{ marginBottom: 0 }}><Link to="/sources" style={{ textDecoration: 'underline' }}>Alle Quellen</Link></p>
      </div>
    </>
  );
}
