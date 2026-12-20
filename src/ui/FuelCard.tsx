import fuel from '../../content/fuel.json';
import { fuelAmountText, fuelCalcText, type FuelItem } from '../engine/fuel';

/** Snacks während Spiel und Lauf (Routine, zählt nicht als Snack des Tages). */
export default function FuelCard({ srcName }: { srcName: (id: string) => string }) {
  const m = fuel.match, r = fuel.running;
  return (
    <div className="card">
      <h2>Während Spiel und Lauf</h2>
      {fuel.intro && <p className="small muted" style={{ marginTop: 0 }}>{fuel.intro}</p>}
      <h3 style={{ fontSize: 16, margin: '8px 0 4px' }}>{m.title}</h3>
      <p className="small" style={{ margin: '0 0 6px' }}>{m.rule}</p>
      <p className="small muted" style={{ margin: '0 0 6px' }}>{m.targetNote}</p>
      <ul className="list small">{(m.items as FuelItem[]).map((x) => (
        <li key={x.id}><span><b>{x.name}</b> <span className="pill">{x.when}</span><br />{fuelAmountText(x)}<br /><span className="muted">{x.note}</span></span></li>
      ))}</ul>
      <p className="small muted">{m.sources.map(srcName).join(' · ')}</p>
      <h3 style={{ fontSize: 16, margin: '8px 0 4px' }}>{m.popular.title}</h3>
      <p className="small muted" style={{ margin: '0 0 6px' }}>{m.popular.note}</p>
      <ul className="list small">{(m.popular.items as FuelItem[]).map((x) => (
        <li key={x.id}><span><b>{x.name}</b> <span className="pill warn">nicht geprüft</span><br />{fuelAmountText(x)}<br /><span className="muted">{x.note}</span></span></li>
      ))}</ul>
      <details className="small muted" style={{ marginBottom: 10 }}>
        <summary>Wie die App die Portionen rechnet</summary>
        <p style={{ margin: '6px 0 0' }}>{m.target} g Kohlenhydrate ÷ Kohlenhydrate pro 100 g × 100 (Nährwerte: Matvaretabellen), auf 5 g gerundet.</p>
        <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{([...m.items, ...m.popular.items] as FuelItem[]).filter((x) => x.food).map((x) => <li key={x.id}>{fuelCalcText(x)}</li>)}</ul>
      </details>
      <h3 style={{ fontSize: 16, margin: '8px 0 4px' }}>{m.before.name}</h3>
      <p className="small" style={{ margin: '0 0 6px' }}>{m.before.text}</p>
      <p className="small muted">{m.before.sources.map(srcName).join(' · ')}</p>
      <h3 style={{ fontSize: 16, margin: '8px 0 4px' }}>{r.title}</h3>
      <ul className="list small">{r.bands.map((b) => <li key={b.label}><span><b>{b.label}</b><br /><span className="muted">{b.text}</span></span></li>)}</ul>
      <p className="small" style={{ margin: '6px 0' }}>{r.halfMarathon}</p>
      <p className="small muted" style={{ marginBottom: 0 }}>{r.sources.map(srcName).join(' · ')}</p>
    </div>
  );
}
