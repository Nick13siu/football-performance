import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { MAX_STEP, videoCoach, videoRpes } from '../engine/videoProgress';
import { PICKS, pickMinutes, pickTitle } from './PlaylistPicks';
import VideoEmbed, { useOnline } from './VideoEmbed';
import { gearTag } from './videoRules';

/** Video als Grundlage einer Einheit, mit Coach-Stufe (Steigerung nach RPE). */
export default function BaseVideo({ n, workoutId, open: open0 = false }: { n: number; workoutId?: number; open?: boolean }) {
  const pick = PICKS.find((p) => p.n === n);
  const online = useOnline();
  const [open, setOpen] = useState(open0);
  const rpes = useLiveQuery(async () => videoRpes(n, await db.plans.toArray(), await db.workouts.toArray(), workoutId), [n, workoutId]);
  if (!pick || !rpes) return null;
  const c = videoCoach(pick.kind, rpes);
  return (
    <div className="basevideo" style={{ margin: '8px 0 10px' }}>
      <button className="linklike" style={{ width: '100%', textAlign: 'left', display: 'flex', gap: 8, alignItems: 'center' }} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span style={{ flex: 1, minWidth: 0 }}><b className="small">▶ {pickTitle(pick)}</b><br /><span className="small muted">{pickMinutes(pick)} Min · {gearTag(pick)}</span></span>
        <span className="muted">{open ? '▴' : '▾'}</span>
      </button>
      <div className="small" style={{ marginTop: 6 }}><b>Coach · Stufe {c.level}/{MAX_STEP}:</b> {c.tip}{c.change === 'up' ? ' ↑' : c.change === 'down' ? ' ↓' : ''}</div>
      <details className="small muted"><summary>Warum? ▾</summary>{c.last == null ? 'Nach der Einheit RPE eintragen, dann passt die App die Stufe an.' : `Zuletzt RPE ${c.last}. Ab RPE 6 oder leichter eine Stufe schwerer, ab RPE 9 eine zurück (Planungsregel der App, Prinzip progressive Belastung nach ACSM 2009).`}</details>
      {open && (online ? <div style={{ marginTop: 8 }}><VideoEmbed id={pick.id!} title={pickTitle(pick)} /></div> : <div className="small muted" style={{ marginTop: 6 }}>Offline: Video lädt nicht, mach nur die Übungen.</div>)}
    </div>
  );
}
