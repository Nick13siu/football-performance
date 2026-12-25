import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../db/db';
import type { Exercise } from '../../db/types';
import { useEquipment } from '../../ui/useTraining';
import { LOAD_LABEL } from '../../ui/bits';
import PlaylistPicks from '../../ui/PlaylistPicks';

const LEGS = ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'hip_flexors', 'legs'];
const UPPER = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms'];
const CORE = ['abs', 'core'];

/** Klare Filter statt Methoden-Fachbegriffen (Nick, 25.12.): Kraft, Schutz, Beweglichkeit; Schnellkraft nur Beine, Rumpf nur Rumpf. */
type Goal = 'kraft' | 'schnell' | 'rumpf' | 'schutz' | 'beweg';
const GOAL_METHODS: Record<Goal, string[]> = { kraft: ['h', 'i'], schnell: ['e'], rumpf: ['c'], schutz: ['p'], beweg: ['m', 'r'] };
function goalsFor(id: string): Goal[] {
  if (id === 'band') return ['kraft', 'schnell', 'rumpf', 'schutz', 'beweg'];
  if (LEGS.includes(id)) return ['kraft', 'schnell', 'schutz', 'beweg'];
  if (CORE.includes(id)) return ['kraft', 'rumpf', 'schutz', 'beweg'];
  return ['kraft', 'schutz', 'beweg'];
}
const goalLabel = (g: Goal, id: string) => g === 'kraft' ? 'Kraft' : g === 'schnell' ? 'Schnellkraft' : g === 'rumpf' ? 'Rumpf' : g === 'beweg' ? 'Beweglichkeit' : UPPER.includes(id) ? 'Schulter & Haltung' : 'Schutz';
const hasGoal = (e: Pick<Exercise, 'methods'>, g: Goal) => GOAL_METHODS[g].some((m) => (e.methods as Record<string, unknown>)[m]);

export default function MuscleExercises() {
  const { id = '' } = useParams();
  const group = useLiveQuery(() => db.muscleGroups.get(id), [id]);
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const eq = useEquipment();
  const [method, setMethod] = useState<Goal | 'all'>('all');
  const bandPage = id === 'band';
  const [bandOnly, setBandOnly] = useState(false);
  if (!exercises || !eq) return null;
  const match = (m: string) => (bandPage ? true : id === 'legs' ? LEGS.includes(m) : m === id);
  const withBand = (e: { equipment: string[] }) => e.equipment.includes('band');
  const list = exercises
    .filter((e) => bandPage || e.equipment.every((q) => eq.has(q)))
    .filter((e) => !(bandPage || bandOnly) || withBand(e))
    .filter((e) => e.primary.some(match) || e.secondary.some(match))
    .filter((e) => method === 'all' || hasGoal(e, method))
    .sort((a, b) => (bandPage ? a.name.localeCompare(b.name, 'de') : Number(b.primary.some(match)) - Number(a.primary.some(match))));
  const methods = goalsFor(id).filter((g) => exercises.some((e) => hasGoal(e, g) && (bandPage ? withBand(e) : e.primary.some(match) || e.secondary.some(match))));
  return (
    <>
      <div className="eyebrow" style={{ marginBottom: 8 }}>{bandPage ? 'Mit Terra-Band' : group?.name}</div>
      {bandPage && <div className="notice small" style={{ marginBottom: 10 }}>Alle Band-Übungen, auch die vom Poster „Training mit Widerstandsbändern“ (Fokky). Viele brauchen einen Befestigungspunkt: Band mit Knoten in der Tür einklemmen (Tür zu dir hin schließen, abschließen) oder um einen festen Pfosten legen. Vor jedem Training das Band auf Risse prüfen.{!eq.has('band') && ' Bänder sind in deinem Equipment noch nicht eingetragen (Einstellungen → Equipment).'}</div>}
      <div className="chips">
        <button className={`chip ${method === 'all' ? 'on' : ''}`} onClick={() => setMethod('all')}>Alle</button>
        {methods.map((m) => <button key={m} className={`chip ${method === m ? 'on' : ''}`} onClick={() => setMethod(m)}>{goalLabel(m, id)}</button>)}
        {!bandPage && eq.has('band') && exercises.some((e) => withBand(e) && (e.primary.some(match) || e.secondary.some(match))) && <button className={`chip ${bandOnly ? 'on' : ''}`} onClick={() => setBandOnly(!bandOnly)}>Nur Band</button>}
      </div>
      <div className="card">
        {list.length === 0 && <p className="muted small">Keine passende Übung mit deinem Equipment.</p>}
        <ul className="list">{list.map((e) => (
          <li key={e.id}><Link to={`/training/exercise/${e.id}`} style={{ flex: 1 }}>
            <div><b>{e.name}</b>{bandPage || e.primary.some(match) ? '' : <span className="small muted"> · unterstützend</span>}</div>
            <div className="small muted">{goalsFor(id).filter((g) => hasGoal(e, g)).map((g) => goalLabel(g, id)).join(' · ') || 'Kraft'} · Beinbelastung {LOAD_LABEL[e.legLoad]}</div>
          </Link><span className="muted">›</span></li>
        ))}</ul>
      </div>
      {!bandPage && <PlaylistPicks use={(id === 'legs' ? LEGS : [id]).map((m) => `muscle:${m}`)} title={`Videos aus deiner Playlist: ${group?.name ?? ''}`} />}
    </>
  );
}
