import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import picks from '../../content/playlistPicks.json';
import { db } from '../db/db';
import { parseYouTube } from '../engine/youtube';
import VideoEmbed from './VideoEmbed';

export interface MyVideo { id: string; start?: number; title: string; category: string; addedAt: string }
export const MY_VIDEOS = 'myVideos';
export const loadMyVideos = async () => ((await db.settings.get(MY_VIDEOS))?.value as MyVideo[] | undefined) ?? [];
export const saveMyVideos = (list: MyVideo[]) => db.settings.put({ key: MY_VIDEOS, value: list });
export const useMyVideos = () => useLiveQuery(loadMyVideos, []);
const search = (t: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(t)}`;

/** Ein Video aus der Playlist: abspielen, wenn der Link gespeichert ist, sonst suchen und Link einfügen. */
export function PickRow({ title, why, category, mine }: { title: string; why?: string; category: string; mine: MyVideo[] }) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState('');
  const saved = mine.find((v) => v.title === title);
  const parsed = parseYouTube(link);
  return (
    <li style={{ display: 'block' }}>
      <b className="small">{title}</b>
      {why && <div className="small muted">{why}</div>}
      {saved ? <div style={{ marginTop: 8 }}><VideoEmbed id={saved.id} start={saved.start} title={saved.title} /></div> : (
        <>
          <div className="row small" style={{ gap: 14, marginTop: 4 }}>
            <a href={search(title)} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>Auf YouTube suchen</a>
            <button className="linkbtn small" onClick={() => setOpen(!open)}>Link einfügen</button>
          </div>
          {open && <div className="row" style={{ gap: 8, marginTop: 6 }}>
            <input value={link} placeholder="YouTube: Teilen → Link kopieren" onChange={(e) => setLink(e.target.value)} style={{ flex: 1 }} />
            <button className="btn primary" disabled={!parsed} onClick={async () => { await saveMyVideos([...mine.filter((v) => v.title !== title), { ...parsed!, title, category, addedAt: new Date().toISOString() }]); setOpen(false); setLink(''); }}>Speichern</button>
          </div>}
          {open && link && !parsed && <div className="small" style={{ color: 'var(--warn)' }}>Kein Link zu einem einzelnen YouTube-Video.</div>}
        </>
      )}
    </li>
  );
}

/** Passende Videos aus Nicks Playlist für einen Plan, eine Beschwerde oder einen Bereich. */
export default function PlaylistPicks({ use, title = 'Passend aus deiner Playlist' }: { use: string; title?: string }) {
  const mine = useMyVideos();
  const list = picks.picks.filter((p) => p.use.includes(use));
  if (!mine || list.length === 0) return null;
  return (
    <div className="card">
      <h2>{title}</h2>
      <ul className="list">{list.map((p) => <PickRow key={p.title} title={p.title} why={p.why} category={p.category} mine={mine} />)}</ul>
      <p className="small muted" style={{ marginBottom: 0 }}>Nach Titel ausgewählt, Inhalt nicht von mir angesehen. Einmal Link einfügen, dann läuft das Video direkt hier.</p>
    </div>
  );
}
