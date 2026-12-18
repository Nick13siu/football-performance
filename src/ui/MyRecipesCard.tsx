import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';

/** Ernährung: eigene Rezepte, die zu heute passen, plus Zugang zur ganzen Sammlung. */
export default function MyRecipesCard({ situation }: { situation: string }) {
  const all = useLiveQuery(() => db.myRecipes.toArray(), []);
  if (!all) return null;
  const fit = all.filter((r) => r.tags.includes(situation) || r.tags.includes('meal')).sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite)).slice(0, 5);
  return (
    <div className="card">
      <h2>Meine Rezepte</h2>
      {all.length === 0
        ? <p className="small" style={{ marginTop: 0 }}>Hier landen deine eigenen Rezepte, z. B. aus deinen Kochbüchern. Sie bleiben dauerhaft auf deinem iPhone gespeichert und sind im Backup enthalten.</p>
        : fit.length > 0
          ? <ul className="list">{fit.map((r) => (
              <li key={r.id}><Link to={`/nutrition/recipes/${r.id}`} style={{ flex: 1 }}><b className="small">{r.favorite ? '★ ' : ''}{r.title}</b><br /><span className="small muted">{r.prepMin ? `${r.prepMin} Min · ` : ''}{r.ingredients.slice(0, 3).join(', ')}{r.ingredients.length > 3 ? ' …' : ''}</span></Link><span className="muted">›</span></li>
            ))}</ul>
          : <p className="small muted" style={{ marginTop: 0 }}>Für heute ist noch keins deiner {all.length} Rezepte markiert.</p>}
      <div className="grid2" style={{ marginTop: 8 }}>
        <Link className="btn" to="/nutrition/recipes">Alle Rezepte{all.length ? ` (${all.length})` : ''}</Link>
        <Link className="btn primary" to="/nutrition/recipes/new">+ Rezept</Link>
      </div>
    </div>
  );
}
