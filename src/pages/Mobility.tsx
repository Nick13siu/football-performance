import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { EvidenceBadge } from '../ui/bits';
import { useCalendar } from '../ui/useCalendar';
import { useState } from 'react';
import { effectiveType } from '../engine/dayContext';
import mob from '../../content/mobility.json';
import SourceLine from '../ui/SourceLine';
import type { Exercise } from '../db/types';
import PlaylistPicks from '../ui/PlaylistPicks';
import { dateKey } from '../engine/readiness';

const TYPES = mob.types as Record<string, string>;
const dose = (e?: Exercise) => (e ? Object.values(e.methods)[0]?.reps : '');

const GROUPS: { title: string; ids: string[] }[] = [
  { title: 'Blackroll und Ball', ids: ['roll_calves', 'roll_hamstrings', 'roll_quads', 'roll_glutes_ball', 'roll_upper_back'] },
  { title: 'Mobility und Dehnen', ids: ['worlds_greatest_stretch', 'hip_90_90', 'hip_flexor_stretch', 'ankle_rocker'] },
  { title: 'Massagepistole', ids: ['massage_gun'] },
];

export default function Mobility() {
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const plans = useLiveQuery(() => db.plans.bulkGet(['regen_roll', 'mobility_flow', 'ankle_stability', 'foot_ankle']));
  const cal = useCalendar();
  const sitting = useLiveQuery(async () => !!(await db.checkins.get(dateKey()))?.sitting, []);
  const [sitSel, setSit] = useState<string | null>(null);
  const [region, setRegion] = useState('hip');
  if (!exercises || !plans) return null;
  const tag = cal?.ctx.matchdayTag;
  const tip = tag === 'MD+1' ? 'Gestern war Spiel: heute lockeres Rollen und Mobility statt hartem Training.'
    : tag === 'MD' ? 'Spieltag: kurz Mobility im Aufwärmen (z. B. World’s Greatest Stretch), ausgiebiges Rollen lieber nach dem Spiel.'
    : sitting ? 'Heute viel Sitzen laut Check-in: vor dem Training 3–5 Min Hüftbeuger und Brustwirbelsäule öffnen (Routine „Allgemein“), auch zwischendurch in Pausen.'
    : 'Nach dem Training: 10–15 Min Rollen. An freien Tagen: Mobility-Routine.';
  return (
    <>
      <div className="card">
        <h2>Heute</h2>
        {tag && <span className="pill accent">{tag}</span>}
        <p className="small" style={{ marginBottom: 0 }}>{tip}</p>
      </div>
      {(() => {
        const auto = tag === 'MD' ? 'pre_match' : tag === 'MD+1' ? 'rest' : sitting ? 'general' : cal?.ctx.eventsToday.some((e) => effectiveType(e, cal.overrides) === 'club_training') ? 'pre_training' : 'general';
        const sit = mob.situations.find((x) => x.id === (sitSel ?? auto))!;
        return (
          <div className="card">
            <h2>Nach Situation</h2>
            <div className="chips" style={{ flexWrap: 'wrap' }}>{mob.situations.map((x) => <button key={x.id} className={`chip ${x.id === sit.id ? 'on' : ''}`} onClick={() => setSit(x.id)}>{x.title}</button>)}</div>
            <p className="small" style={{ marginTop: 0 }}><b>ca. {sit.minutes} Min</b> · {sit.types.map((t) => TYPES[t]).join(', ')}</p>
            <p className="small muted">{sit.rule}</p>
            <ol className="steps">{sit.routine.map((id) => { const e = exercises.find((x) => x.id === id); return e && <li key={id}><Link to={`/training/exercise/${id}`} style={{ textDecoration: 'underline' }}>{e.name}</Link> <span className="muted">{dose(e)}</span></li>; })}</ol>
            {'link' in sit && sit.link && <Link className="btn" style={{ marginTop: 8 }} to={sit.link.to}>{sit.link.label}</Link>}
            <SourceLine ids={sit.sources} />
          </div>
        );
      })()}
      <div className="card">
        <h2>Nach Körperregion</h2>
        <div className="chips" style={{ flexWrap: 'wrap' }}>{mob.regions.map((r) => <button key={r.id} className={`chip ${r.id === region ? 'on' : ''}`} onClick={() => setRegion(r.id)}>{r.name}</button>)}</div>
        <ul className="list">{mob.regions.find((r) => r.id === region)!.items.map((it) => { const e = exercises.find((x) => x.id === it.exerciseId); return e && (
          <li key={it.exerciseId}><Link to={`/training/exercise/${e.id}`} style={{ flex: 1 }}><b className="small">{e.name}</b><div className="small muted">{dose(e)}</div></Link><span className="pill">{TYPES[it.type]}</span></li>
        ); })}</ul>
        <p className="small muted" style={{ marginBottom: 0 }}>Dynamisch und Aktivierung vor der Belastung, statisch und Rollen eher danach oder am Ruhetag.</p>
      </div>
      {plans.filter(Boolean).map((p) => (
        <Link key={p!.id} to={`/training/plan/${p!.id}`} className="card" style={{ display: 'block' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}><b>{p!.name}</b><span className="muted">›</span></div>
          <p className="small muted" style={{ margin: '6px 0 0' }}>{p!.goal}</p>
        </Link>
      ))}
      {GROUPS.map((g) => (
        <div className="card" key={g.title}>
          <h2>{g.title}</h2>
          <ul className="list">{g.ids.map((id) => exercises.find((e) => e.id === id)).filter(Boolean).map((e) => (
            <li key={e!.id}><Link to={`/training/exercise/${e!.id}`} style={{ flex: 1 }}><b className="small">{e!.name}</b><div className="small muted">{Object.values(e!.methods)[0]?.reps}</div></Link><EvidenceBadge e={e!.evidence} /></li>
          ))}</ul>
        </div>
      ))}
      <div className="card small">
        <h2>Was die Forschung sagt</h2>
        <p style={{ marginTop: 0 }}><b>Blackroll:</b> Eine Meta-Analyse (Wiewelhove 2019) fand nach dem Rollen etwas weniger Muskelschmerz-Empfinden (ca. 6 %) und vor der Belastung etwas mehr Beweglichkeit (ca. 4 %). Die Autoren bewerten die Effekte als eher klein.</p>
        <p><b>Massagepistole:</b> Konnte ich nicht prüfen. Für die App wurde keine Studie dazu ausgewertet, deshalb gibt es nur Sicherheitsregeln, keine Wirkversprechen.</p>
        <p style={{ marginBottom: 0 }}><Link to="/sources" style={{ textDecoration: 'underline' }}>Alle Quellen</Link></p>
      </div>
      <PlaylistPicks use="mobility" />
    </>
  );
}
