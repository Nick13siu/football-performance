import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { tagLabel } from '../ui/myRecipes';

export default function MyRecipeDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const r = useLiveQuery(() => db.myRecipes.get(Number(id)), [id]);
  if (r === undefined) return null;
  if (!r) return <div className="card"><p>Rezept nicht gefunden.</p><Link to="/nutrition/recipes">Zu meinen Rezepten</Link></div>;
  return (
    <>
      <Link to="/nutrition/recipes" className="small muted">← Meine Rezepte</Link>
      <div className="card" style={{ marginTop: 8 }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{r.title}</div>
          <button className="iconbtn" aria-label={r.favorite ? 'Favorit entfernen' : 'Als Favorit markieren'} onClick={() => db.myRecipes.update(r.id!, { favorite: !r.favorite })} style={{ fontSize: 20 }}>{r.favorite ? '★' : '☆'}</button>
        </div>
        <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          {r.prepMin ? <span className="pill">{r.prepMin} Min</span> : null}
          {r.servings ? <span className="pill">{r.servings} Portion{r.servings === 1 ? '' : 'en'}</span> : null}
          {r.tags.map((t) => <span key={t} className="pill accent">{tagLabel(t)}</span>)}
        </div>
        {r.photo && <img src={r.photo} alt={`Foto: ${r.title}`} style={{ width: '100%', borderRadius: 12, marginTop: 10 }} />}
      </div>
      <div className="card">
        <h2>Zutaten</h2>
        <ul className="list">{r.ingredients.map((x, i) => <li key={i}><span className="small"><b>{x}</b></span></li>)}</ul>
      </div>
      {r.steps.length > 0 && <div className="card">
        <h2>Zubereitung</h2>
        <ol className="steps">{r.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </div>}
      {(r.notes || r.source) && <div className="card">
        {r.notes && <p className="small" style={{ marginTop: 0 }}>{r.notes}</p>}
        {r.source && <p className="small muted" style={{ marginBottom: 0 }}>Quelle: {r.source}</p>}
      </div>}
      <div className="grid2">
        <Link className="btn" to={`/nutrition/recipes/${r.id}/edit`}>Bearbeiten</Link>
        <button className="btn" onClick={async () => { if (window.confirm(`„${r.title}“ löschen?`)) { await db.myRecipes.delete(r.id!); nav('/nutrition/recipes', { replace: true }); } }}>Löschen</button>
      </div>
    </>
  );
}
