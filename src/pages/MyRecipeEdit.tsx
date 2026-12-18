import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { db } from '../db/db';
import type { MyRecipe } from '../db/types';
import { RECIPE_TAGS, compressPhoto, lines, parseRecipeText, saveRecipe } from '../ui/myRecipes';
import { recognizeText } from '../ui/ocr';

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
  const [raw, setRaw] = useState('');
  const [ocr, setOcr] = useState<{ p: number; status: string } | null>(null);
  const [filled, setFilled] = useState('');

  /** Erkannten oder eingefügten Text in die Felder verteilen; vorhandene Eingaben werden nur ergänzt, wenn sie leer sind. */
  const fill = (text: string) => {
    const r = parseRecipeText(text);
    if (r.title && !title.trim()) setTitle(r.title);
    if (r.ingredients.length) setIngredients(r.ingredients.join('\n'));
    if (r.steps.length) setSteps(r.steps.join('\n'));
    if (r.servings && !servings) setServings(String(r.servings));
    if (r.prepMin && !prepMin) setPrepMin(String(r.prepMin));
    setFilled(`Erkannt: ${r.title ? 'Titel, ' : ''}${r.ingredients.length} Zutaten, ${r.steps.length} Schritte. Bitte kurz prüfen und korrigieren.`);
  };
  const fromPhoto = async (f: File) => {
    setErr(''); setFilled('');
    try {
      const small = await compressPhoto(f, 2000, 0.9);
      setPhoto(await compressPhoto(f));
      setOcr({ p: 0, status: 'Starte' });
      const text = await recognizeText(small, (p, status) => setOcr({ p, status }));
      setRaw(text);
      fill(text);
    } catch (x) { setErr(`Texterkennung fehlgeschlagen: ${(x as Error).message}. Du kannst den Text auch über Live Text kopieren und unten einfügen.`); }
    finally { setOcr(null); }
  };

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
        {!id && <div className="notice small" style={{ marginBottom: 4 }}>
          <b>Schnell aus dem Kochbuch:</b> Foto der Rezeptseite machen, die App liest Titel, Zutaten und Schritte selbst aus. Die Erkennung läuft nur auf deinem iPhone; beim ersten Mal lädt sie einmalig etwa 15 MB.
          <label className="btn primary block" style={{ margin: '10px 0 0', color: 'var(--accent-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {ocr ? `Lese Text … ${Math.round(ocr.p * 100)} %` : 'Foto aufnehmen oder wählen'}
            <input type="file" accept="image/*" style={{ display: 'none' }} disabled={!!ocr} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) fromPhoto(f); }} />
          </label>
          <details style={{ marginTop: 8 }}>
            <summary>Oder Text einfügen (z. B. mit Live Text kopiert)</summary>
            <p className="muted" style={{ margin: '6px 0' }}>iPhone: Foto öffnen, lange auf den Text drücken, „Alles auswählen“ und „Kopieren“, dann hier einfügen.</p>
            <textarea rows={5} value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="Rezepttext hier einfügen" />
            <button className="btn block" type="button" style={{ marginTop: 6 }} disabled={!raw.trim()} onClick={() => fill(raw)}>Felder ausfüllen</button>
          </details>
          {filled && <div style={{ marginTop: 8, color: 'var(--ok)' }}>{filled}</div>}
        </div>}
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
