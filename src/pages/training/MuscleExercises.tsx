import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../../db/db';
import type { MethodKey } from '../../db/types';
import { useEquipment } from '../../ui/useTraining';
import { METHOD_LABEL, LOAD_LABEL } from '../../ui/bits';
import PlaylistPicks from '../../ui/PlaylistPicks';

const LEGS = ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'hip_flexors', 'legs'];

export default function MuscleExercises() {
  const { id = '' } = useParams();
  const group = useLiveQuery(() => db.muscleGroups.get(id), [id]);
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const eq = useEquipment();
  const [method, setMethod] = useState<MethodKey | 'all'>('all');
  const bandPage = id === 'band';
  const [bandOnly, setBandOnly] = useState(false);
  if (!exercises || !eq) return null;
  const match = (m: string) => (bandPage ? true : id === 'legs' ? LEGS.includes(m) : m === id);
  const withBand = (e: { equipment: string[] }) => e.equipment.includes('band');
  const list = exercises
    .filter((e) => bandPage || e.equipment.every((q) => eq.has(q)))
    .filter((e) => !(bandPage || bandOnly) || withBand(e))
    .filter((e) => e.primary.some(match) || e.secondary.some(match))
    .filter((e) => method === 'all' || e.methods[method])
    .sort((a, b) => (bandPage ? a.name.localeCompare(b.name, 'de') : Number(b.primary.some(match)) - Number(a.primary.some(match))));
  const methods = (['h', 'i', 'e', 'p', 'c', 'r', 'm'] as MethodKey[]).filter((m) => exercises.some((e) => e.methods[m] && (bandPage ? withBand(e) : e.primary.some(match) || e.secondary.some(match))));
  return (
    <>
      <div className="eyebrow" style={{ marginBottom: 8 }}>{bandPage ? 'Mit Terra-Band' : group?.name}</div>
      {bandPage && <div className="notice small" style={{ marginBottom: 10 }}>Alle Band-Übungen, auch die vom Poster „Training mit Widerstandsbändern“ (Fokky). Viele brauchen einen Befestigungspunkt: Band mit Knoten in der Tür einklemmen (Tür zu dir hin schließen, abschließen) oder um einen festen Pfosten legen. Vor jedem Training das Band auf Risse prüfen.{!eq.has('band') && ' Bänder sind in deinem Equipment noch nicht eingetragen (Einstellungen → Equipment).'}</div>}
      <div className="chips">
        <button className={`chip ${method === 'all' ? 'on' : ''}`} onClick={() => setMethod('all')}>Alle</button>
        {methods.map((m) => <button key={m} className={`chip ${method === m ? 'on' : ''}`} onClick={() => setMethod(m)}>{METHOD_LABEL[m]}</button>)}
        {!bandPage && eq.has('band') && exercises.some((e) => withBand(e) && (e.primary.some(match) || e.secondary.some(match))) && <button className={`chip ${bandOnly ? 'on' : ''}`} onClick={() => setBandOnly(!bandOnly)}>Nur Band</button>}
      </div>
      <div className="card">
        {list.length === 0 && <p className="muted small">Keine passende Übung mit deinem Equipment.</p>}
        <ul className="list">{list.map((e) => (
          <li key={e.id}><Link to={`/training/exercise/${e.id}`} style={{ flex: 1 }}>
            <div><b>{e.name}</b>{bandPage || e.primary.some(match) ? '' : <span className="small muted"> · unterstützend</span>}</div>
            <div className="small muted">{Object.keys(e.methods).map((k) => METHOD_LABEL[k]).join(' · ')} · Beinbelastung {LOAD_LABEL[e.legLoad]}</div>
          </Link><span className="muted">›</span></li>
        ))}</ul>
      </div>
      {!bandPage && <PlaylistPicks use={(id === 'legs' ? LEGS : [id]).map((m) => `muscle:${m}`)} title={`Videos aus deiner Playlist: ${group?.name ?? ''}`} note="Nach Titel zugeordnet (z. B. „Push Day“ → Brust, Schultern, Trizeps; „Ganzkörper“ → Beine, Brust, Rücken, Core)." />}
    </>
  );
}
