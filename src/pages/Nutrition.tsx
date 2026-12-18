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
import { matchDayMeals, plate, plateDay, type Plate } from '../engine/dayNutrition';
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
  const pl = plate(plateDay(data.ctx.matchdayTag, id === 'pre_training'));
  // Spieltag: Mahlzeiten nach Anstoßzeit statt allgemeiner Beispiele
  const match = data.ctx.matchdayTag === 'MD' ? data.ctx.nextMatch : undefined;
  if (match) pl.meals = matchDayMeals(new Date(match.start));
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
        <h2>Teller-Regel für heute</h2>
        <div style={{ fontWeight: 700, marginBottom: 4 }}>{pl.title}</div>
        <p className="small muted" style={{ marginTop: 0 }}>{pl.why}</p>
        <div className="row" style={{ gap: 14, alignItems: 'center' }}>
          <PlateSvg parts={pl.parts} />
          <ul className="list small" style={{ flex: 1, margin: 0 }}>{pl.parts.map((x) => (
            <li key={x.label}><span><b><span className="plate-dot" style={{ background: PLATE_COLOR[x.label] }} />{x.share} {x.label}</b><br /><span className="muted">{x.examples}</span></span></li>
          ))}</ul>
        </div>
        <h3 className="small" style={{ margin: '12px 0 4px' }}>So kann der Tag aussehen</h3>
        <ul style={{ margin: 0, paddingLeft: 18 }}>{pl.meals.map((m) => <li key={m} className="small">{m}</li>)}</ul>
        <p className="small muted" style={{ marginBottom: 0 }}>Die Teller-Anteile gelten für jede Hauptmahlzeit, die Mengen sind Beispiele. Dein einer Snack pro Tag bleibt. Quelle: Athlete's Plate (UCCS mit den Sport-Dietitians des US-Olympiakomitees), eine Praxishilfe, keine Studie.</p>
      </div>
      <div className="card">
        <h2>Rezepte für heute</h2>
        <ul className="list">{recipesFor(today.id).map((r) => { return (
          <li key={r.id}><Link to={`/nutrition/snack/${r.id}?s=${today.id}`} style={{ flex: 1 }}><b className="small">{r.title}</b><br /><span className="small muted">{r.prepMin ? `${r.prepMin} Min` : 'sofort'} · {r.ingredients.map((x) => x.label.replace(/ \(.*\)$/, '')).join(', ')}</span></Link><span className="muted">›</span></li>
        ); })}</ul>
        <p className="small muted" style={{ marginBottom: 0 }}>Antippen für Zutaten, Mengen, Zubereitung und Alternativen.</p>
      </div>
      <MyRecipesCard situation={today.id} />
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
      <PlaylistPicks use="nutrition" title="Ideen aus deiner Playlist" note="Zum Einkaufen und Ausprobieren. Die Aussagen in den Videos habe ich nicht geprüft. Bei Widerspruch gelten Teller-Regel und Snack-Vorgabe der App." />
      <p className="small muted">{snacks.note} Keine medizinische Beratung. <Link to="/sources" style={{ textDecoration: 'underline' }}>Quellen</Link></p>
    </>
  );
}

const PLATE_COLOR: Record<string, string> = { Beilage: '#f2b544', 'Gemüse/Obst': '#4ade80', 'Eiweiß': '#f27a5e' };

/** Kleiner Teller als Kreisdiagramm (Anteile aus der Teller-Regel). */
function PlateSvg({ parts }: { parts: Plate['parts'] }) {
  const r = 38, c = 44;
  const starts = parts.map((_, i) => -Math.PI / 2 + parts.slice(0, i).reduce((sum, p) => sum + p.frac, 0) * 2 * Math.PI);
  return (
    <svg width={88} height={88} viewBox="0 0 88 88" role="img" aria-label={parts.map((p) => `${p.share} ${p.label}`).join(', ')} style={{ flexShrink: 0 }}>
      <circle cx={c} cy={c} r={43} fill="var(--surface-2)" stroke="var(--border)" />
      {parts.map((p, i) => {
        const a = starts[i], a2 = a + p.frac * 2 * Math.PI;
        const d = `M${c},${c} L${c + r * Math.cos(a)},${c + r * Math.sin(a)} A${r},${r} 0 ${p.frac > 0.5 ? 1 : 0} 1 ${c + r * Math.cos(a2)},${c + r * Math.sin(a2)} Z`;
        return <path key={p.label} d={d} fill={PLATE_COLOR[p.label]} stroke="var(--surface)" strokeWidth={2} />;
      })}
    </svg>
  );
}
