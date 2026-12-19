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
  if (!exercises || !eq) return null;
  const match = (m: string) => (id === 'legs' ? LEGS.includes(m) : m === id);
  const list = exercises
    .filter((e) => e.equipment.every((q) => eq.has(q)))
    .filter((e) => e.primary.some(match) || e.secondary.some(match))
    .filter((e) => method === 'all' || e.methods[method])
    .sort((a, b) => Number(b.primary.some(match)) - Number(a.primary.some(match)));
  const methods = (['h', 'i', 'e', 'p', 'c', 'r', 'm'] as MethodKey[]).filter((m) => exercises.some((e) => e.methods[m] && (e.primary.some(match) || e.secondary.some(match))));
  return (
    <>
      <div className="eyebrow" style={{ marginBottom: 8 }}>{group?.name}</div>
      <div className="chips">
        <button className={`chip ${method === 'all' ? 'on' : ''}`} onClick={() => setMethod('all')}>Alle</button>
        {methods.map((m) => <button key={m} className={`chip ${method === m ? 'on' : ''}`} onClick={() => setMethod(m)}>{METHOD_LABEL[m]}</button>)}
      </div>
      <div className="card">
        {list.length === 0 && <p className="muted small">Keine passende Übung mit deinem Equipment.</p>}
        <ul className="list">{list.map((e) => (
          <li key={e.id}><Link to={`/training/exercise/${e.id}`} style={{ flex: 1 }}>
            <div><b>{e.name}</b>{e.primary.some(match) ? '' : <span className="small muted"> · unterstützend</span>}</div>
            <div className="small muted">{Object.keys(e.methods).map((k) => METHOD_LABEL[k]).join(' · ')} · Beinbelastung {LOAD_LABEL[e.legLoad]}</div>
          </Link><span className="muted">›</span></li>
        ))}</ul>
      </div>
      <PlaylistPicks use={(id === 'legs' ? LEGS : [id]).map((m) => `muscle:${m}`)} title={`Videos aus deiner Playlist: ${group?.name ?? ''}`} note="Nach Titel zugeordnet (z. B. „Push Day“ → Brust, Schultern, Trizeps; „Ganzkörper“ → Beine, Brust, Rücken, Core)." />
    </>
  );
}
