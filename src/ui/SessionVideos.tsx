import { useState } from 'react';
import { db } from '../db/db';
import type { Plan } from '../db/types';
import { videoPlan } from '../engine/weekPlan';
import { LOAD_LABEL } from './bits';
import { PICKS, pickMinutes, pickTitle, type Pick } from './PlaylistPicks';
import VideoEmbed from './VideoEmbed';
import { gearTag, needsTowel, videoGearOk } from './videoRules';

/** Videos einer Einheit: aus plan.videoPicks, nur mit Material am Ort; Handtuch-Videos hinten. */
export function sessionVideos(plan: Plan, sessionKey: string, have?: Set<string>): { pick: Pick; label?: string }[] {
  return (plan.videoPicks ?? []).filter((v) => !v.sessions || v.sessions.includes(sessionKey))
    .map((v) => ({ pick: PICKS.find((p) => p.n === v.n)!, label: v.label }))
    .filter((x) => x.pick && pickMinutes(x.pick) && videoGearOk(x.pick, have))
    .sort((a, b) => Number(needsTowel(a.pick)) - Number(needsTowel(b.pick)));
}
/** Beinlast eines Videos (Planungsregel der App, wie im Wochenplaner). */
export const videoLegLoad = (p: Pick) => videoPlan({ n: p.n, title: p.title, kind: p.kind, min: pickMinutes(p), hard: p.hard }).legLoad;

export default function SessionVideos({ plan, sessionKey, list }: { plan: Plan; sessionKey: string; list: { pick: Pick; label?: string }[] }) {
  const [sel, setSel] = useState(list[0]?.pick.n);
  const [done, setDone] = useState<number | null>(null);
  const cur = list.find((x) => x.pick.n === sel) ?? list[0];
  if (!cur) return null;
  const log = async (p: Pick) => {
    const min = pickMinutes(p) ?? 10;
    const vp = videoPlan({ n: p.n, title: p.title, kind: p.kind, min, hard: p.hard });
    const end = new Date(); const begin = new Date(end.getTime() - min * 60000);
    await db.workouts.add({ title: `${plan.name}: ▶ ${pickTitle(p)}`, planId: plan.id, sessionKey, startedAt: begin.toISOString(), finishedAt: end.toISOString(), durationMin: min, legLoad: vp.legLoad, impact: vp.impact });
    setDone(p.n);
  };
  return (
    <>
      <ul className="list">{list.map(({ pick: p, label }) => (
        <li key={p.n} style={{ cursor: 'pointer' }} onClick={() => setSel(p.n)}>
          <div style={{ flex: 1 }}>
            {label && <span className="pill" style={{ marginBottom: 4 }}>{label}</span>}
            <div className="small"><b>{p.n === cur.pick.n ? '▶ ' : ''}{pickTitle(p)}</b></div>
            <div className="small muted">▶ {pickMinutes(p)} Min · Beine {LOAD_LABEL[videoLegLoad(p)]} · {gearTag(p)}</div>
          </div>
        </li>
      ))}</ul>
      {cur.pick.id && <div style={{ marginTop: 8 }}><VideoEmbed id={cur.pick.id} title={pickTitle(cur.pick)} /></div>}
      <button className="btn block primary" style={{ marginTop: 8 }} disabled={done === cur.pick.n} onClick={() => log(cur.pick)}>{done === cur.pick.n ? '✓ Eingetragen' : `✓ Video gemacht (${pickMinutes(cur.pick)} Min)`}</button>
    </>
  );
}
