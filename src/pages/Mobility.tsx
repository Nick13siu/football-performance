import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useCalendar } from '../ui/useCalendar';
import { useState } from 'react';
import { effectiveType } from '../engine/dayContext';
import mob from '../../content/mobility.json';
import SourceLine from '../ui/SourceLine';
import type { Exercise } from '../db/types';
import PlaylistPicks from '../ui/PlaylistPicks';
import { dateKey } from '../engine/readiness';
import ExerciseAnim from '../ui/anim/ExerciseAnim';
import { animFor } from '../ui/anim/library';

/** Übung als Kachel mit Animation (Nick, 24.12.: Mobility optisch schöner). */
function Tile({ e, tag, n }: { e: Exercise; tag?: string; n?: number }) {
  const a = animFor(e.id);
  return (
    <li className="mob-tile">
      <Link to={`/training/exercise/${e.id}`}>
        {n != null && <span className="mob-n">{n}</span>}
        <div className="anim-mini">{a ? <ExerciseAnim anim={a} height={64} /> : <span style={{ fontSize: 34 }}>🧘</span>}</div>
        <b>{e.name}</b>
        <span className="small muted">{dose(e)}</span>
        {tag && <span className="pill" style={{ alignSelf: 'flex-start' }}>{tag}</span>}
      </Link>
    </li>
  );
}

const TYPES = mob.types as Record<string, string>;
const dose = (e?: Exercise) => (e ? Object.values(e.methods)[0]?.reps : '');

const GROUPS: { title: string; ids: string[] }[] = [
  { title: 'Blackroll und Ball', ids: ['roll_calves', 'roll_hamstrings', 'roll_quads', 'roll_glutes_ball', 'roll_upper_back'] },
  { title: 'Mobility und Dehnen', ids: ['worlds_greatest_stretch', 'hip_90_90', 'hip_flexor_stretch', 'ankle_rocker'] },
  { title: 'Massagepistole', ids: ['massage_gun'] },
];

export default function Mobility() {
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const plans = useLiveQuery(() => db.plans.bulkGet(['regen_roll', 'mobility_flow', 'knee_thigh']));
  const cal = useCalendar();
  const sitting = useLiveQuery(async () => !!(await db.checkins.get(dateKey()))?.sitting, [dateKey()]);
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
      <div className="mob-hero">
        <span className="mob-hero-ico" aria-hidden="true">{tag === 'MD+1' ? '🛌' : tag === 'MD' ? '⚽' : sitting ? '🪑' : '🧘'}</span>
        <div><div className="small" style={{ opacity: .85 }}>Heute{tag ? ` · ${tag}` : ''}</div><b>{tip}</b></div>
      </div>
      <div className="split"><div>
      {(() => {
        const auto = tag === 'MD' ? 'pre_match' : tag === 'MD+1' ? 'rest' : sitting ? 'general' : cal?.ctx.eventsToday.some((e) => effectiveType(e, cal.overrides) === 'club_training') ? 'pre_training' : 'general';
        const sit = mob.situations.find((x) => x.id === (sitSel ?? auto))!;
        return (
          <div className="card">
            <h2>Nach Situation</h2>
            <div className="chips" style={{ flexWrap: 'wrap' }}>{mob.situations.map((x) => <button key={x.id} className={`chip ${x.id === sit.id ? 'on' : ''}`} onClick={() => setSit(x.id)}>{x.title}</button>)}</div>
            <p className="small" style={{ marginTop: 0 }}><b>ca. {sit.minutes} Min</b> · {sit.types.map((t) => TYPES[t]).join(', ')}</p>
            <details className="small muted"><summary>Warum? ▾</summary>{sit.rule}</details>
            <ul className="optgrid">{sit.routine.map((id, i) => { const e = exercises.find((x) => x.id === id); return e && <Tile key={id} e={e} n={i + 1} />; })}</ul>
            {'link' in sit && sit.link && <Link className="btn" style={{ marginTop: 8 }} to={sit.link.to}>{sit.link.label}</Link>}
            <SourceLine ids={sit.sources} />
          </div>
        );
      })()}
      </div><div>
      <div className="card">
        <h2>Nach Körperregion</h2>
        <div className="chips" style={{ flexWrap: 'wrap' }}>{mob.regions.map((r) => <button key={r.id} className={`chip ${r.id === region ? 'on' : ''}`} onClick={() => setRegion(r.id)}>{r.name}</button>)}</div>
        <ul className="optgrid">{mob.regions.find((r) => r.id === region)!.items.map((it) => { const e = exercises.find((x) => x.id === it.exerciseId); return e && <Tile key={it.exerciseId} e={e} tag={TYPES[it.type]} />; })}</ul>
        
      </div>
      </div></div>
      <div className="wide-grid three">{plans.filter(Boolean).map((p) => (
        <Link key={p!.id} to={`/training/plan/${p!.id}`} className="card run-tile" style={{ display: 'block', '--k': '#38bdf8' } as React.CSSProperties}>
          <div className="row" style={{ justifyContent: 'space-between' }}><b>{p!.name}</b><span className="muted">›</span></div>
          <p className="small muted" style={{ margin: '6px 0 0' }}>{p!.goal}</p>
        </Link>
      ))}</div>
      <div className="wide-grid">{GROUPS.map((g) => (
        <div className="card" key={g.title}>
          <h2>{g.title}</h2>
          <ul className="optgrid">{g.ids.map((id) => exercises.find((e) => e.id === id)).filter(Boolean).map((e) => <Tile key={e!.id} e={e!} />)}</ul>
        </div>
      ))}</div>
      <PlaylistPicks use="mobility" />
    </>
  );
}
