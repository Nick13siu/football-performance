import { useSearchParams } from 'react-router-dom';
import ExerciseAnim from '../ui/anim/ExerciseAnim';
import { ANIMS } from '../ui/anim/library';
import { timeline } from '../ui/anim/engine';

// Interne Prüfseite: zeigt jede Position jeder Animation als Standbild. ?only=id1,id2 filtert.
// ?strip=6 zeigt stattdessen 6 gleichmäßig verteilte Zwischenbilder pro Animation (prüft die Übergänge).
export default function AnimGallery() {
  const [q] = useSearchParams();
  const only = q.get('only')?.split(',');
  const strip = Number(q.get('strip') ?? 0);
  const list = Object.entries(ANIMS).filter(([id]) => !only || only.includes(id));
  if (strip > 0) return (
    <div>
      <style>{'.app{max-width:none!important}.topbar,.nav{display:none!important}.anim figcaption{display:none}'}</style>
      {list.map(([id, a]) => { const total = timeline(a).total; return (
        <div key={id} style={{ fontSize: 10 }}>
          <div>{id}</div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${strip}, 1fr)`, gap: 2 }}>
            {Array.from({ length: strip }, (_, k) => <ExerciseAnim key={k} anim={a} atMs={(total * k) / strip} height={Number(q.get("h") ?? 150)} />)}
          </div>
        </div>
      ); })}
    </div>
  );
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
      {list.flatMap(([id, a]) => a.frames.slice(0, only ? 9 : 4).map((_, i) => (
        <div key={`${id}-${i}`} style={{ fontSize: 10 }}>
          <div>{id} #{i}</div>
          <ExerciseAnim anim={a} still={i} height={190} />
        </div>
      )))}
    </div>
  );
}
