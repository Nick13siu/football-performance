import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { db } from '../db/db';
import type { MyRecipe } from '../db/types';
import { RECIPE_TAGS, compressPhoto, lines, saveRecipe } from '../ui/myRecipes';

/** Rezept anlegen oder bearbeiten. Zutaten und Schritte: je Zeile ein Eintrag. */
export default function MyRecipeEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const [orig, setOrig] = useState<MyRecipe | null>(null);
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [servings, setServings] = useState('');
  const [prepMin, setPrepMin] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [steps, setSteps] = useState('');
  const [notes, setNotes] = useState('');
  const [source, setSource] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!id) return;
    db.myRecipes.get(Number(id)).then((r) => {
      if (!r) return;
      setOrig(r); setTitle(r.title); setTags(r.tags); setServings(r.servings ? String(r.servings) : ''); setPrepMin(r.prepMin ? String(r.prepMin) : '');
      setIngredients(r.ingredients.join('\n')); setSteps(r.steps.join('\n')); setNotes(r.notes ?? ''); setSource(r.source ?? ''); setPhoto(r.photo);
    });
  }, [id]);

  const save = async () => {
    const ing = lines(ingredients);
    if (!title.trim()) return setErr('Bitte einen Titel eingeben.');
    if (!ing.length) return setErr('Bitte mindestens eine Zutat eingeben (eine pro Zeile).');
    const newId = await saveRecipe({
      ...(orig ?? {}), id: orig?.id, title: title.trim(), tags, ingredients: ing, steps: lines(steps),
      servings: servings ? Number(servings) : undefined, prepMin: prepMin ? Number(prepMin) : undefined,
      notes: notes.trim() || undefined, source: source.trim() || undefined, photo,
    });
    nav(`/nutrition/recipes/${newId}`, { replace: true });
  };

  return (
    <>
      <Link to={id ? `/nutrition/recipes/${id}` : '/nutrition/recipes'} className="small muted">← Abbrechen</Link>
      <div className="card" style={{ marginTop: 8 }}>
        <h2>{id ? 'Rezept bearbeiten' : 'Neues Rezept'}</h2>
        <label>Titel</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="z. B. Overnight Oats mit Beeren" />
        <label>Passt zu</label>
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>{RECIPE_TAGS.map((t) => (
          <button key={t.id} type="button" className={`chip ${tags.includes(t.id) ? 'on' : ''}`} onClick={() => setTags((x) => (x.includes(t.id) ? x.filter((y) => y !== t.id) : [...x, t.id]))}>{t.label}</button>
        ))}</div>
        <div className="grid2">
          <div><label>Portionen</label><input type="number" inputMode="numeric" min={1} value={servings} onChange={(e) => setServings(e.target.value)} /></div>
          <div><label>Zubereitung (Min)</label><input type="number" inputMode="numeric" min={0} value={prepMin} onChange={(e) => setPrepMin(e.target.value)} /></div>
        </div>
        <label>Zutaten mit Menge (eine pro Zeile)</label>
        <textarea rows={6} value={ingredients} onChange={(e) => setIngredients(e.target.value)} placeholder={'100 g Haferflocken\n250 ml Milch\n1 Banane'} />
        <label>Zubereitung (ein Schritt pro Zeile)</label>
        <textarea rows={5} value={steps} onChange={(e) => setSteps(e.target.value)} placeholder={'Haferflocken mit Milch aufkochen.\n3 Minuten quellen lassen.\nBanane in Scheiben darauf.'} />
        <label>Notizen</label>
        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="z. B. gut vorzubereiten, schmeckt auch kalt" />
        <label>Quelle</label>
        <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="z. B. Buchtitel, Seite 42" />
        <label>Foto (optional)</label>
        {photo && <img src={photo} alt="Rezeptfoto" style={{ width: '100%', borderRadius: 12, marginBottom: 8 }} />}
        <div className="grid2">
          <label className="btn" style={{ margin: 0, color: 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {photo ? 'Anderes Foto' : 'Foto wählen'}
            <input type="file" accept="image/*" style={{ display: 'none' }} onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = '';
              if (f) { try { setPhoto(await compressPhoto(f)); } catch (x) { setErr((x as Error).message); } }
            }} />
          </label>
          {photo && <button className="btn" type="button" onClick={() => setPhoto(undefined)}>Foto entfernen</button>}
        </div>
        {err && <div className="notice error small" style={{ marginTop: 8 }}>{err}</div>}
        <button className="btn primary block" style={{ marginTop: 12 }} onClick={save}>Speichern</button>
      </div>
    </>
  );
}
