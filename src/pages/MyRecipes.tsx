import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { RECIPE_TAGS, exportRecipes, importRecipes, tagLabel } from '../ui/myRecipes';

/** Alle eigenen Rezepte: suchen, nach Anlass filtern, importieren und exportieren. */
export default function MyRecipes() {
  const all = useLiveQuery(() => db.myRecipes.orderBy('title').toArray(), []);
  const [tag, setTag] = useState('');
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');
  const file = useRef<HTMLInputElement>(null);
  if (!all) return null;
  const needle = q.trim().toLowerCase();
  const list = all
    .filter((r) => !tag || r.tags.includes(tag))
    .filter((r) => !needle || r.title.toLowerCase().includes(needle) || r.ingredients.some((i) => i.toLowerCase().includes(needle)))
    .sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite));
  return (
    <>
      <Link to="/nutrition" className="small muted">← Ernährung</Link>
      <div className="card" style={{ marginTop: 8 }}>
        <h2>Meine Rezepte</h2>
        <p className="small" style={{ marginTop: 0 }}>Deine Rezepte bleiben auf diesem Gerät gespeichert und sind in jedem Backup enthalten. Tipp: Seite im Kochbuch fotografieren und als Foto anhängen.</p>
        <Link className="btn primary block" to="/nutrition/recipes/new">+ Neues Rezept</Link>
        {all.length > 0 && <input style={{ marginTop: 10 }} placeholder="Suchen: Titel oder Zutat" value={q} onChange={(e) => setQ(e.target.value)} />}
      </div>
      {all.length > 0 && <div className="chips">
        <button className={`chip ${tag === '' ? 'on' : ''}`} onClick={() => setTag('')}>Alle</button>
        {RECIPE_TAGS.map((t) => <button key={t.id} className={`chip ${tag === t.id ? 'on' : ''}`} onClick={() => setTag(t.id)}>{t.label}</button>)}
      </div>}
      {all.length > 0 && <div className="card">
        {list.length === 0 ? <p className="small muted" style={{ margin: 0 }}>Kein Rezept passt zu diesem Filter.</p> : (
          <ul className="list">{list.map((r) => (
            <li key={r.id}>
              <Link to={`/nutrition/recipes/${r.id}`} className="row" style={{ flex: 1, gap: 10 }}>
                {r.photo && <img src={r.photo} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }} />}
                <span><b className="small">{r.favorite ? '★ ' : ''}{r.title}</b><br /><span className="small muted">{[r.prepMin ? `${r.prepMin} Min` : '', r.tags.map(tagLabel).join(', ')].filter(Boolean).join(' · ') || `${r.ingredients.length} Zutaten`}</span></span>
              </Link>
              <span className="muted">›</span>
            </li>
          ))}</ul>
        )}
      </div>}
      <div className="card">
        <h2>Importieren und sichern</h2>
        <p className="small" style={{ marginTop: 0 }}>Eine Rezept-Datei (.json) kannst du hier einlesen, z. B. wenn ich dir Rezepte aus deinen Büchern als Datei vorbereite. Gleiche Rezepte werden nicht doppelt angelegt.</p>
        <input ref={file} type="file" accept="application/json,.json" style={{ display: 'none' }} onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = '';
          if (!f) return;
          try { const r = await importRecipes(await f.text()); setMsg(`${r.added} Rezept${r.added === 1 ? '' : 'e'} hinzugefügt${r.skipped ? `, ${r.skipped} schon vorhanden` : ''}.`); }
          catch (err) { setMsg(`Import fehlgeschlagen: ${(err as Error).message}`); }
        }} />
        <div className="grid2">
          <button className="btn" onClick={() => file.current?.click()}>Datei importieren</button>
          <button className="btn" disabled={!all.length} onClick={exportRecipes}>Rezepte exportieren</button>
        </div>
        {msg && <div className="notice small" style={{ marginTop: 8 }}>{msg}</div>}
      </div>
    </>
  );
}
