import fuel from '../../content/fuel.json';
import { fuelCalcText, gramsForCarbs, type FuelItem } from '../engine/fuel';

/** Bilder statt Text (Nick, 24.12.): Emoji als Lebensmittel-Bild, offline verfügbar. */
const PIC: Record<string, string> = { dates: '🌴', gummies: '🍬', iso: '🥤', gel: '⚡', orange: '🍊', banana: '🍌', raisins: '🍇', cola: '🥫', biscuit: '🍪', honey: '🍯' };
const SHORT: Record<string, string> = { dates: 'Datteln', gummies: 'Fruchtgummi', iso: 'Iso-Getränk', gel: 'Energiegel', orange: 'Orange', banana: 'Banane', raisins: 'Rosinen', cola: 'Cola', biscuit: 'Butterkekse', honey: 'Honig' };
/** Kurze Mengenangabe für die Kachel. */
const amount = (x: FuelItem) => {
  if (x.food) return `ca. ${gramsForCarbs(x.food, fuel.match.target).grams} ${x.unit ?? 'g'}`;
  return x.id === 'iso' ? 'ca. 500 ml' : x.id === 'gel' ? '1 Gel' : '';
};

function Tiles({ items }: { items: FuelItem[] }) {
  return (
    <ul className="food-tiles">{items.map((x) => (
      <li key={x.id} className="food-tile">
        <span className="food-pic" aria-hidden="true">{PIC[x.id] ?? '🍽️'}</span>
        <b>{SHORT[x.id] ?? x.name}</b>
        <span className="small">{amount(x)}</span>
        <details className="food-more"><summary aria-label={`${x.name}: Hinweis`}>ℹ️</summary><span className="small muted">{x.name}. {x.note}</span></details>
      </li>
    ))}</ul>
  );
}

/** Snacks während Spiel und Lauf (Routine, zählt nicht als Snack des Tages). */
export default function FuelCard({ srcName }: { srcName: (id: string) => string }) {
  const m = fuel.match, r = fuel.running;
  return (
    <div className="card">
      <h2>Während Spiel und Lauf</h2>
      <div className="small" style={{ margin: '0 0 8px' }}>⏸️ <b>Halbzeit</b> · eine Portion</div>
      <Tiles items={m.items as FuelItem[]} />
      <div className="small muted" style={{ margin: '12px 0 8px' }}>Verbreitet, ohne Studienbeleg · erst im Training testen</div>
      <Tiles items={m.popular.items as FuelItem[]} />
      <div className="food-row">
        <span className="food-pic" aria-hidden="true">🧃</span>
        <div style={{ flex: 1, minWidth: 0 }}><b>Rote-Bete-Shot</b><div className="small muted">optional · 2–3 h vor Anstoß</div></div>
      </div>
      <h3 style={{ fontSize: 16, margin: '14px 0 8px' }}>🏃 Beim Laufen</h3>
      <ul className="food-tiles three">{r.bands.map((b, i) => (
        <li key={b.label} className="food-tile"><span className="food-pic" aria-hidden="true">{['💧', '⚡', '⚡⚡'][i]}</span><b>{b.label.replace('bis etwa ', '≤ ').replace('länger als ', '> ')}</b><span className="small">{['nichts nötig', 'Gel / Sportgetränk', 'mehr Gels, Glukose + Fruktose'][i]}</span></li>
      ))}</ul>
      <div className="small" style={{ marginTop: 8 }}>🏅 Halbmarathon: 1 Gel bei km 10–12</div>
      <details className="small muted" style={{ marginTop: 10 }}>
        <summary>Warum? ▾</summary>
        <p style={{ margin: '6px 0 0' }}>{m.rule}</p>
        <p style={{ margin: '6px 0 0' }}>Portion = {m.target} g Kohlenhydrate (Planungsregel der App, Nährwerte: Matvaretabellen, auf 5 g gerundet).</p>
        <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{([...m.items, ...m.popular.items] as FuelItem[]).filter((x) => x.food).map((x) => <li key={x.id}>{fuelCalcText(x)}</li>)}</ul>
        <p style={{ margin: '6px 0 0' }}>{m.before.text}</p>
        {r.bands.map((b) => <p key={b.label} style={{ margin: '6px 0 0' }}><b>{b.label}:</b> {b.text}</p>)}
        <p style={{ margin: '6px 0 0' }}>{r.halfMarathon}</p>
        <p style={{ margin: '6px 0 0' }}>{[...new Set([...m.sources, ...m.before.sources, ...m.popular.sources, ...r.sources])].map(srcName).join(' · ')}</p>
      </details>
    </div>
  );
}
