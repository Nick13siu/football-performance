import { db } from '../db/db';
import type { MyRecipe } from '../db/types';

/** Wofür ein eigenes Rezept passt. Die Snack-Situationen sind dieselben wie beim Snack des Tages. */
export const RECIPE_TAGS: { id: string; label: string }[] = [
  { id: 'meal', label: 'Hauptmahlzeit' },
  { id: 'breakfast', label: 'Frühstück' },
  { id: 'md_minus_1', label: 'Tag vor dem Spiel' },
  { id: 'pre_match', label: 'Spieltag vor Anstoß' },
  { id: 'pre_training', label: 'Vor dem Training' },
  { id: 'post', label: 'Nach Spiel/Training' },
  { id: 'rest', label: 'Ruhetag' },
];
export const tagLabel = (id: string) => RECIPE_TAGS.find((t) => t.id === id)?.label ?? id;

export const lines = (text: string) => text.split('\n').map((l) => l.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, '').trim()).filter(Boolean);

export async function saveRecipe(r: Omit<MyRecipe, 'createdAt' | 'updatedAt'> & { createdAt?: string }): Promise<number> {
  const now = new Date().toISOString();
  return db.myRecipes.put({ ...r, createdAt: r.createdAt ?? now, updatedAt: now } as MyRecipe);
}

/** Foto verkleinern (längste Seite 1200 px, JPEG), damit Speicher und Backup klein bleiben. */
export async function compressPhoto(file: File, max = 1200, quality = 0.8): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Bild konnte nicht gelesen werden.')); i.src = url; });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality);
  } finally { URL.revokeObjectURL(url); }
}

type ImportRow = Partial<MyRecipe> & { title?: string };
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : undefined);
const arr = (v: unknown) => (Array.isArray(v) ? v.map(String).map((x) => x.trim()).filter(Boolean) : typeof v === 'string' ? lines(v) : []);

/** Prüft eine Rezept-Datei und macht daraus saubere Rezepte (unbekannte Felder werden ignoriert). */
export function parseRecipeFile(text: string): Omit<MyRecipe, 'createdAt' | 'updatedAt'>[] {
  const parsed = JSON.parse(text) as unknown;
  const rows: ImportRow[] = Array.isArray(parsed) ? parsed : Array.isArray((parsed as { recipes?: unknown }).recipes) ? (parsed as { recipes: ImportRow[] }).recipes : [];
  if (!rows.length) throw new Error('Keine Rezepte in der Datei gefunden.');
  const known = new Set(RECIPE_TAGS.map((t) => t.id));
  return rows.map((r, i) => {
    const title = str(r.title);
    if (!title) throw new Error(`Rezept ${i + 1} hat keinen Titel.`);
    const ingredients = arr(r.ingredients);
    if (!ingredients.length) throw new Error(`„${title}“ hat keine Zutaten.`);
    return {
      title, ingredients, steps: arr(r.steps),
      tags: arr(r.tags).filter((t) => known.has(t)),
      servings: typeof r.servings === 'number' ? r.servings : undefined,
      prepMin: typeof r.prepMin === 'number' ? r.prepMin : undefined,
      notes: str(r.notes), source: str(r.source),
      photo: typeof r.photo === 'string' && r.photo.startsWith('data:image/') ? r.photo : undefined,
      favorite: !!r.favorite,
    };
  });
}

/** Import: gleiche Rezepte (Titel + Quelle) werden nicht doppelt angelegt. */
export async function importRecipes(text: string): Promise<{ added: number; skipped: number }> {
  const list = parseRecipeFile(text);
  const existing = await db.myRecipes.toArray();
  const key = (r: { title: string; source?: string }) => `${r.title.toLowerCase()}|${(r.source ?? '').toLowerCase()}`;
  const have = new Set(existing.map(key));
  let added = 0, skipped = 0;
  for (const r of list) {
    if (have.has(key(r))) { skipped++; continue; }
    await saveRecipe(r); have.add(key(r)); added++;
  }
  return { added, skipped };
}

export async function exportRecipes() {
  const recipes = (await db.myRecipes.toArray()).map(({ id: _id, ...r }) => r);
  const json = JSON.stringify({ app: 'elevenx-recipes', exportedAt: new Date().toISOString(), recipes }, null, 2);
  const name = `elevenx-rezepte-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([json], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'ELEVENX-Rezepte' }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
