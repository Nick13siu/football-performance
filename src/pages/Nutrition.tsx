import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import snacks from '../../content/snacks.json';
import supplements from '../../content/supplements.json';
import { recipesFor } from '../engine/snackRecipe';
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
        <ul className="list">{recipesFor(today.id).map((r) => { return (
          <li key={r.id}><Link to={`/nutrition/snack/${r.id}?s=${today.id}`} style={{ flex: 1 }}><b className="small">{r.title}</b><br /><span className="small muted">{r.prepMin ? `${r.prepMin} Min` : 'sofort'} · {r.ingredients.map((x) => x.label.replace(/ \(.*\)$/, '')).join(', ')}</span></Link><span className="muted">›</span></li>
        ); })}</ul>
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
      <details className="card">
        <summary><b>Andere Tage</b></summary>
        <ul className="list small">{all.filter((s) => s.id !== id).map((s) => (
          <li key={s.id}><span><b>{s.title}</b><br /><span className="muted">{s.options.join(', ')}</span></span></li>
        ))}</ul>
      </details>
      <details className="card">
        <summary><b>Bewusst nicht als Snack</b></summary>
        <ul className="list small">{snacks.notUsed.map((n) => <li key={n.item}><span><b>{n.item}</b><br /><span className="muted">{n.reason}</span></span></li>)}</ul>
      </details>
      <PlaylistPicks use="nutrition" title="Ideen aus deiner Playlist" note="Zum Einkaufen und Ausprobieren. Die Aussagen in den Videos habe ich nicht geprüft. Bei Widerspruch gilt die Snack-Vorgabe der App." />
      <p className="small muted">{snacks.note} Keine medizinische Beratung. <Link to="/sources" style={{ textDecoration: 'underline' }}>Quellen</Link></p>
    </>
  );
}
