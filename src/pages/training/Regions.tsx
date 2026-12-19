import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import TrainingTabs from './TrainingTabs';
import { useEquipment } from '../../ui/useTraining';

const LEGS = ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'hip_flexors'];

export default function Regions() {
  const groups = useLiveQuery(() => db.muscleGroups.toArray());
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const eq = useEquipment();
  const active = useLiveQuery(() => db.workouts.filter((w) => !w.finishedAt).first());
  if (!groups || !exercises || !eq) return null;
  const usable = exercises.filter((e) => e.equipment.every((q) => eq.has(q)));
  const count = (id: string) => usable.filter((e) => (id === 'legs' ? [...e.primary, ...e.secondary].some((m) => LEGS.includes(m) || m === 'legs') : e.primary.includes(id) || e.secondary.includes(id))).length;
  const sections: [string, string][] = [['upper', 'Oberkörper'], ['core', 'Rumpf'], ['lower', 'Unterkörper']];
  return (
    <>
      <TrainingTabs />
      {active && <Link to={`/training/workout/${active.id}`} className="card" style={{ display: 'block', borderColor: 'var(--accent)' }}><h2>Laufendes Training</h2><b>{active.title}</b> <span className="muted small">fortsetzen ›</span></Link>}
      {sections.map(([r, label]) => (
        <div key={r}>
          <div className="eyebrow" style={{ margin: '12px 0 8px' }}>{label}</div>
          <div className="grid2">
            {groups.filter((g) => g.region === r).map((g) => (
              <Link key={g.id} to={`/training/muscle/${g.id}`} className="tile"><b>{g.name}</b><span>{count(g.id)} Übungen</span></Link>
            ))}
          </div>
        </div>
      ))}
      <div className="eyebrow" style={{ margin: '12px 0 8px' }}>Nach Material</div>
      <div className="grid2">
        <Link to="/training/muscle/band" className="tile"><b>Mit Terra-Band</b><span>{exercises.filter((e) => e.equipment.includes('band')).length} Übungen</span></Link>
      </div>
      <p className="small muted" style={{ marginTop: 16 }}>Es werden nur Übungen gezeigt, für die dein Equipment reicht (Einstellungen → Equipment). <Link to="/sources" style={{ textDecoration: 'underline' }}>Quellenverzeichnis</Link></p>
    </>
  );
}
