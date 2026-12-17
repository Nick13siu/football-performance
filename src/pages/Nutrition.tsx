import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import snacks from '../../content/snacks.json';
import supplements from '../../content/supplements.json';
import { recipesFor, recipeTotals } from '../engine/snackRecipe';
import { useCalendar } from '../ui/useCalendar';
import { snackSituation } from '../engine/snack';
import { EvidenceBadge } from '../ui/bits';
import FuelCard from '../ui/FuelCard';
import { dayCompass, gramRange } from '../engine/dayNutrition';
import type { Evidence } from '../db/types';

type Situation = { id: string; title: string; target: string; why: string; options: string[]; sources: string[]; evidence: string };

export default function Nutrition() {
  const data = useCalendar();
  const sources = useLiveQuery(() => db.sources.toArray());
  const profile = useLiveQuery(() => db.profile.get('me'));
  if (!data || !sources) return null;
  const compass = dayCompass(data.ctx.matchdayTag);
  const kg = profile?.bodyWeightKg;
  const all = snacks.situations as Situation[];
  const id = snackSituation(data.ctx, data.overrides);
  const today = all.find((s) => s.id === id)!;
  const srcName = (sid: string) => { const s = sources.find((x) => x.id === sid); return s ? `${s.authors} (${s.year || 'o. J.'})` : sid; };
  return (
    <>
      <div className="card">
        <h2>Dein Snack heute</h2>
        <div style={{ fontSize: 20, fontWeight: 700 }}>{today.title}</div>
        {data.ctx.matchdayTag && <span className="pill accent" style={{ marginTop: 6 }}>{data.ctx.matchdayTag}</span>}
        <p className="small" style={{ marginBottom: 6 }}><b>Ziel:</b> {today.target}</p>
        <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>{today.options.map((o) => <span key={o} className="pill">{o}</span>)}</div>
        <p className="small muted" style={{ margin: '0 0 8px' }}>Warum: {today.why}</p>
        <div className="row small muted" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
          <EvidenceBadge e={today.evidence as Evidence} />
          <span>{today.sources.map(srcName).join(' · ')}</span>
        </div>
      </div>
      <div className="card">
        <h2>Tages-Kompass</h2>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>{compass.title}</div>
        <ul className="list small">
          <li><span className="muted">Kohlenhydrate</span><span style={{ textAlign: 'right', maxWidth: '65%' }}>{compass.carb ? <><b>{kg ? gramRange(compass.carb, kg) : compass.carbText}</b>{kg ? <><br /><span className="muted">{compass.carbText} × {kg} kg</span></> : null}</> : compass.carbText}</span></li>
          <li><span className="muted">Protein</span><span style={{ textAlign: 'right' }}><b>{kg ? gramRange(compass.protein, kg) : `${String(compass.protein[0]).replace('.', ',')}${compass.protein[1] !== compass.protein[0] ? `–${String(compass.protein[1]).replace('.', ',')}` : ''} g/kg`}</b>{kg ? <><br /><span className="muted">{String(compass.protein[0]).replace('.', ',')}{compass.protein[1] !== compass.protein[0] ? `–${String(compass.protein[1]).replace('.', ',')}` : ''} g/kg × {kg} kg</span></> : null}</span></li>
        </ul>
        <p className="small" style={{ margin: '8px 0 4px' }}>{compass.focus}</p>
        {!kg && <p className="small muted" style={{ margin: 0 }}>Trag dein Gewicht in den Einstellungen ein, dann rechnet die App Gramm aus.</p>}
        <p className="small muted" style={{ marginBottom: 0 }}>Tagesmengen für alle Mahlzeiten zusammen. Dein einer Snack pro Tag bleibt. Quelle: Abreu 2021 (Konsens für erwachsene Profis, als Richtwert).</p>
      </div>
      <div className="card">
        <h2>Rezepte für heute</h2>
        <ul className="list">{recipesFor(today.id).map((r) => { const t = recipeTotals(r); return (
          <li key={r.id}><Link to={`/nutrition/snack/${r.id}?s=${today.id}`} style={{ flex: 1 }}><b className="small">{r.title}</b><br /><span className="small muted">{r.prepMin ? `${r.prepMin} Min` : 'sofort'} · ca. {t.carb} g Kohlenhydrate{t.protein >= 5 ? ` · ${t.proteinComplete ? 'ca.' : 'mind.'} ${t.protein} g Protein` : ''}</span></Link><span className="muted">›</span></li>
        ); })}</ul>
        <p className="small muted" style={{ marginBottom: 0 }}>Antippen für Zutaten, Mengen, Zubereitung und Alternativen.</p>
      </div>
      <div className="card">
        <h2>Deine Routinen</h2>
        <ul className="list small">{snacks.routines.map((r) => (
          <li key={r.id}><span><b>{r.title}</b> <span className="pill ok">{r.verdict}</span><br /><span className="muted">{r.text}</span><br /><span className="muted">{r.sources.map(srcName).join(' · ')}</span></span></li>
        ))}</ul>
      </div>
      <FuelCard srcName={srcName} />
      <div className="card">
        <h2>Nahrungsergänzung: Einordnung</h2>
        <p className="small muted" style={{ marginTop: 0 }}>{supplements.note}</p>
        <ul className="list small">{supplements.items.map((x) => (
          <li key={x.id}><span><b>{x.title}</b><br /><span className="muted">{x.text}</span><br /><span className="muted">{x.sources.map(srcName).join(' · ')}</span></span></li>
        ))}</ul>
      </div>
      <div className="card">
        <h2>Andere Tage</h2>
        <ul className="list small">{all.filter((s) => s.id !== id).map((s) => (
          <li key={s.id}><span><b>{s.title}</b><br /><span className="muted">{s.options.join(', ')}</span></span></li>
        ))}</ul>
      </div>
      <div className="card">
        <h2>Bewusst nicht als Snack</h2>
        <ul className="list small">{snacks.notUsed.map((n) => <li key={n.item}><span><b>{n.item}</b><br /><span className="muted">{n.reason}</span></span></li>)}</ul>
      </div>
      <p className="small muted">{snacks.note} Keine Mengenempfehlung für einzelne Lebensmittel und keine medizinische Beratung. <Link to="/sources" style={{ textDecoration: 'underline' }}>Quellen</Link></p>
    </>
  );
}
