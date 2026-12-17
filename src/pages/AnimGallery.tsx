import { useSearchParams } from 'react-router-dom';
import ExerciseAnim from '../ui/anim/ExerciseAnim';
import { ANIMS } from '../ui/anim/library';

// Interne Prüfseite: zeigt jede Position jeder Animation als Standbild. ?only=id1,id2 filtert.
export default function AnimGallery() {
  const [q] = useSearchParams();
  const only = q.get('only')?.split(',');
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
      {Object.entries(ANIMS).filter(([id]) => !only || only.includes(id)).flatMap(([id, a]) => a.frames.slice(0, only ? 9 : 4).map((_, i) => (
        <div key={`${id}-${i}`} style={{ fontSize: 10 }}>
          <div>{id} #{i}</div>
          <ExerciseAnim anim={a} still={i} height={190} />
        </div>
      )))}
    </div>
  );
}
