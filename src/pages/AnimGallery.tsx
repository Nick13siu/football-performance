import ExerciseAnim from '../ui/anim/ExerciseAnim';
import { ANIMS } from '../ui/anim/library';

// Interne Prüfseite: zeigt jede Position jeder Animation als Standbild.
export default function AnimGallery() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
      {Object.entries(ANIMS).flatMap(([id, a]) => a.frames.slice(0, 4).map((_, i) => (
        <div key={`${id}-${i}`} style={{ fontSize: 10 }}>
          <div>{id} #{i}</div>
          <ExerciseAnim anim={a} still={i} height={190} />
        </div>
      )))}
    </div>
  );
}
