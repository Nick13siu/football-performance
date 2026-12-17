import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import snacks from '../../content/snacks.json';
import foodsData from '../../content/foods.json';
import { RECIPES, recipeTotals } from '../engine/snackRecipe';
import SourceLine from '../ui/SourceLine';

const de = (n: number) => n.toLocaleString('de-DE');

export default function SnackDetail() {
  const { id } = useParams();
  const [q] = useSearchParams();
  const profile = useLiveQuery(() => db.profile.get('me'), []);
  const r = RECIPES.find((x) => x.id === id);
  if (!r) return <div className="card"><p>Nicht gefunden.</p><Link to="/nutrition">Zurück</Link></div>;
  const sit = snacks.situations.find((s) => s.id === (q.get('s') ?? r.situations[0])) ?? snacks.situations.find((s) => s.id === r.situations[0])!;
  const t = recipeTotals(r);
  const w = profile?.bodyWeightKg;
  return (
    <>
      <Link to="/nutrition" className="small muted">← Ernährung</Link>
      <div className="card" style={{ marginTop: 8 }}>
        <h2>{sit.title}</h2>
        <div style={{ fontSize: 22, fontWeight: 700 }}>{r.title}</div>
        <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          <span className="pill">{r.prepMin ? `${r.prepMin} Min Zubereitung` : 'keine Zubereitung'}</span>
          <span className="pill accent">ca. {t.carb} g Kohlenhydrate</span>
          {t.protein >= 1 && <span className="pill">{t.proteinComplete ? 'ca.' : 'mind.'} {t.protein} g Protein</span>}
        </div>
      </div>
      <div className="card">
        <h2>Zutaten und Mengen</h2>
        <ul className="list">{t.rows.map((x) => (
          <li key={x.food + x.grams}><span className="small"><b>{x.grams} g</b> {x.label}</span><span className="small muted">{de(x.carb)} g KH{x.protein !== undefined ? ` · ${de(x.protein)} g P` : ''}</span></li>
        ))}</ul>
        <p className="small muted" style={{ marginBottom: 0 }}>Rechenweg: Menge × Wert pro 100 g ÷ 100, z. B. {t.rows[0].grams} g {t.rows[0].name} × {de(t.rows[0].per100.carb)} g KH / 100 g = {de(t.rows[0].carb)} g. {foodsData.note}</p>
        <SourceLine ids={['matvaretabellen']} />
      </div>
      <div className="card">
        <h2>Zubereitung</h2>
        <ol className="steps">{r.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </div>
      <div className="card">
        <h2>Wann und warum</h2>
        <p className="small" style={{ marginTop: 0 }}><b>Ziel:</b> {sit.target}</p>
        <p className="small">{sit.why}</p>
        {sit.id === 'md_minus_1' && w && <p className="small">Für den ganzen Tag heißt das bei {w} kg: 6–8 g × {w} kg = {6 * w}–{8 * w} g Kohlenhydrate. Der Snack ist nur ein Teil davon.</p>}
        {sit.id === 'post' && <p className="small muted">Dein Proteinshake nach dem Training zählt in der App nicht als Snack. Wenn du ihn schon getrunken hast, reicht hier eine kleinere Portion.</p>}
        <SourceLine ids={sit.sources} />
      </div>
      <div className="card">
        <h2>Alternativen</h2>
        <ul style={{ margin: 0, paddingLeft: 18 }}>{r.alternatives.map((a, i) => <li key={i} className="small">{a}</li>)}</ul>
        <p className="small muted" style={{ marginBottom: 0 }}>Bei Alternativen ändern sich die Nährwerte; die App rechnet nur das Grundrezept.</p>
      </div>
    </>
  );
}
