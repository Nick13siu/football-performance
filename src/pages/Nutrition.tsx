import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import snacks from '../../content/snacks.json';
import supplements from '../../content/supplements.json';
import { recipesOfDay, type Recipe } from '../engine/snackRecipe';
import { dateKey } from '../engine/readiness';
import { useCalendar } from '../ui/useCalendar';
import { snackSituation } from '../engine/snack';
import { EvidenceBadge } from '../ui/bits';
import FuelCard from '../ui/FuelCard';
import MyRecipesCard from '../ui/MyRecipesCard';
import PlaylistPicks from '../ui/PlaylistPicks';
import type { Evidence } from '../db/types';

type Situation = { id: string; title: string; target: string; why: string; options: string[]; sources: string[]; evidence: string };

export default function Nutrition() {
  const data = useCalendar();
  const sources = useLiveQuery(() => db.sources.toArray());
  if (!data || !sources) return null;
  const all = snacks.situations as Situation[];
  const id = snackSituation(data.ctx, data.overrides);
  const today = all.find((s) => s.id === id)!;
  const rec = recipesOfDay(today.id, dateKey(new Date()));
  const srcName = (sid: string) => { const s = sources.find((x) => x.id === sid); return s ? `${s.authors} (${s.year || 'o. J.'})` : sid; };
  return (
    <>
      <div className="card">
        <h2>Dein Snack heute</h2>
        <div style={{ fontSize: 20, fontWeight: 700 }}>{today.title}</div>
        {data.ctx.matchdayTag && <span className="pill accent" style={{ marginTop: 6 }}>{data.ctx.matchdayTag}</span>}
        <div className="row" style={{ flexWrap: 'wrap', gap: 6, margin: '10px 0 8px' }}>{today.options.map((o) => <span key={o} className="pill">{o}</span>)}</div>
        <details className="small muted"><summary>Warum? ▾</summary>
          <p style={{ margin: '6px 0' }}><b>Ziel:</b> {today.target}</p>
          <p style={{ margin: '6px 0' }}>{today.why}</p>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}><EvidenceBadge e={today.evidence as Evidence} /><span>{today.sources.map(srcName).join(' · ')}</span></div>
        </details>
      </div>
      <div className="card">
        <h2>Rezepte für heute</h2>
        <ul className="list">{rec.today.map((r) => <RecipeRow key={r.id} r={r} s={today.id} />)}</ul>
        {rec.more.length > 0 && <details className="small"><summary className="muted">Weitere {rec.more.length} ▾</summary><ul className="list">{rec.more.map((r) => <RecipeRow key={r.id} r={r} s={today.id} />)}</ul></details>}
      </div>
      <MyRecipesCard situation={today.id} />
      <details className="card">
        <summary><b>Deine Routinen</b></summary>
        <ul className="list small">{snacks.routines.map((r) => (
          <li key={r.id}><span><b>{r.title}</b> <span className="pill ok">{r.verdict}</span><br /><span className="muted">{r.text}</span><br /><span className="muted">{r.sources.map(srcName).join(' · ')}</span></span></li>
        ))}</ul>
      </details>
      <FuelCard srcName={srcName} />
      <details className="card">
        <summary><b>Nahrungsergänzung: Einordnung</b></summary>
        <p className="small muted" style={{ marginTop: 0 }}>{supplements.note}</p>
        <ul className="list small">{supplements.items.map((x) => (
          <li key={x.id}><span><b>{x.title}</b><br /><span className="muted">{x.text}</span><br /><span className="muted">{x.sources.map(srcName).join(' · ')}</span></span></li>
        ))}</ul>
      </details>
      <PlaylistPicks use="nutrition" title="Ideen aus deiner Playlist" />
      <p className="small muted"><Link to="/sources" style={{ textDecoration: 'underline' }}>Quellen</Link></p>
    </>
  );
}

function RecipeRow({ r, s }: { r: Recipe; s: string }) {
  return <li><Link to={`/nutrition/snack/${r.id}?s=${s}`} style={{ flex: 1 }}><b className="small">{r.title}</b><br /><span className="small muted">{r.prepMin ? `${r.prepMin} Min` : 'sofort'} · {r.ingredients.map((x) => x.label.replace(/ \(.*\)$/, '')).join(', ')}</span></Link><span className="muted">›</span></li>;
}
