import { Link, useParams, useSearchParams } from 'react-router-dom';
import snacks from '../../content/snacks.json';
import foodsData from '../../content/foods.json';
import { RECIPES, recipeTotals } from '../engine/snackRecipe';
import SourceLine from '../ui/SourceLine';

const de = (n: number) => n.toLocaleString('de-DE');
/** "1 Banane" bleibt so, "Honig" wird zu "15 g Honig"; Hinweise in Klammern bleiben. */
const amount = (label: string, grams: number) => (/^(\d|½|¼|ca\.)/.test(label) ? label : `${grams} g ${label}`);

export default function SnackDetail() {
  const { id } = useParams();
  const [q] = useSearchParams();
  const r = RECIPES.find((x) => x.id === id);
  if (!r) return <div className="card"><p>Nicht gefunden.</p><Link to="/nutrition">Zurück</Link></div>;
  const sit = snacks.situations.find((s) => s.id === (q.get('s') ?? r.situations[0])) ?? snacks.situations.find((s) => s.id === r.situations[0])!;
  const t = recipeTotals(r);
  return (
    <>
      <Link to="/nutrition" className="small muted">← Ernährung</Link>
      <div className="card" style={{ marginTop: 8 }}>
        <h2>{sit.title}</h2>
        <div style={{ fontSize: 22, fontWeight: 700 }}>{r.title}</div>
        <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          <span className="pill">{r.prepMin ? `${r.prepMin} Min Zubereitung` : 'keine Zubereitung'}</span>
        </div>
      </div>
      <div className="card">
        <h2>Zutaten und Mengen</h2>
        <ul className="list">{t.rows.map((x) => (
          <li key={x.food + x.grams}><span className="small"><b>{amount(x.label, x.grams)}</b></span></li>
        ))}</ul>
        <details className="small muted" style={{ marginTop: 8 }}>
          <summary>Nährwerte anzeigen</summary>
          <p style={{ margin: '6px 0 0' }}>ca. {t.carb} g Kohlenhydrate{t.protein >= 1 ? `, ${t.proteinComplete ? 'ca.' : 'mind.'} ${t.protein} g Protein` : ''}. Rechenweg: Menge × Wert pro 100 g ÷ 100, z. B. {t.rows[0].grams} g {t.rows[0].name} × {de(t.rows[0].per100.carb)} g / 100 g = {de(t.rows[0].carb)} g Kohlenhydrate. {foodsData.note}</p>
        <SourceLine ids={['matvaretabellen']} />
        </details>
      </div>
      <div className="card">
        <h2>Zubereitung</h2>
        <ol className="steps">{r.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
      </div>
      <div className="card">
        <h2>Wann und warum</h2>
        <p className="small" style={{ marginTop: 0 }}><b>Ziel:</b> {sit.target}</p>
        <p className="small">{sit.why}</p>
        {sit.id === 'md_minus_1' && <p className="small">Der Snack ist nur ein Teil davon: Für den ganzen Tag gilt die Teller-Regel (halber Teller Beilage) auf der Ernährungsseite.</p>}
        {sit.id === 'post' && <p className="small muted">Dein Proteinshake nach dem Training zählt in der App nicht als Snack. Wenn du ihn schon getrunken hast, reicht hier eine kleinere Portion.</p>}
        <SourceLine ids={sit.sources} />
      </div>
      <div className="card">
        <h2>Alternativen</h2>
        <ul style={{ margin: 0, paddingLeft: 18 }}>{r.alternatives.map((a, i) => <li key={i} className="small">{a}</li>)}</ul>
        <p className="small muted" style={{ marginBottom: 0 }}>Mit Alternativen ändert sich das Rezept etwas; die Menge bleibt ungefähr gleich.</p>
      </div>
    </>
  );
}
