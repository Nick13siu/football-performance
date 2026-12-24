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
const GEAR_LABEL: Record<string, string> = { dumbbells: 'Kurzhanteln', pullup_bar: 'Klimmzugstange', band: 'Bänder', plyobox: 'Plyobox', mat: 'Matte', table: 'Tisch', backpack: 'Rucksack', ab_roller: 'Ab-Roller' };
/** Material eines Videos in einem Satz (geprüft aus Transkript/Beschreibung, siehe checked). */
export function gearText(p: Pick): string {
  if (!p.gear) return p.checked === 'intro' ? 'Material unbekannt (im Video nur Musik oder Intro)' : 'Material nicht geprüft';
  const dev = p.gear.length ? `Gerät: ${p.gear.map((g) => GEAR_LABEL[g] ?? g).join(', ')}` : 'kein Gerät nötig';
  return `${dev}${p.needs ? `, dazu ${p.needs}` : ''}`;
}
/** Zeitbedarf: Minuten aus dem Videotitel (Nick, 24.12.), sonst echte Videolänge. */
export const pickMinutes = (p: Pick) => p.min ?? p.videoMin;
const search = (t: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(t)}`;

export interface Pick { n: number; title: string; titleDe?: string; lang?: string; category: string; why: string; use: string[]; min?: number; id?: string; hard?: boolean; kind?: 'speed' | 'legs' | 'upper' | 'zone2' | 'core' | 'mobility'; phases?: ('prep' | 'season' | 'break')[]; gear?: string[]; videoMin?: number; needs?: string; checked?: 'transcript' | 'chapters' | 'intro'; content?: string; /** Kurztitel für Listen. */ short?: string; /** Bereich auf der Videoseite (Nick, 24.12.: jedes Video einzeln). */ area?: string; /** DIY-Arten, zu denen das Video wirklich passt. */ diy?: string[] }
export const PICKS = picks.picks as Pick[];
export const PICK_ORDER = picks.order as string[];
export const picksFor = (use: string | string[]) => { const u = Array.isArray(use) ? use : [use]; return PICKS.filter((p) => p.use.some((x) => u.includes(x))); };
/** Kurze, nicht harte Videos für ein Zeitbudget (Motivation „Wie viel Zeit hast du heute?“). */
export const quickVideos = (budget: number, allowHard = false) => PICKS.filter((p) => p.min && p.min <= budget && (allowHard || !p.hard) && !['Ernährung (Ideen, nicht geprüft)', 'Ausgleichssport', 'Motivation'].includes(p.category)).sort((a, b) => (b.min ?? 0) - (a.min ?? 0));
export const pickTitle = (p: Pick) => p.titleDe ?? p.title;
/** Kurzname eines Videos, z. B. „Pull Day“. */
export const pickShort = (p: Pick) => p.short ?? (p.titleDe ?? p.title).split(/ [|–-] /)[0].slice(0, 40);
/** Kurzname mit Minuten aus dem Titel, z. B. „Pull Day · 30 Min“. */
export const pickLabel = (p: Pick) => { const m = pickMinutes(p); return m ? `${pickShort(p)} · ${m} Min` : pickShort(p); };

/** Ein Video aus der Playlist: abspielen, wenn die ID bekannt oder der Link gespeichert ist, sonst suchen und Link einfügen. */
export function PickRow({ pick, mine }: { pick: Pick; mine: MyVideo[] }) {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState('');
  const { title, why, category } = pick;
  const saved = pick.id ? { id: pick.id, start: undefined, title } : mine.find((v) => v.title === title);
  const parsed = parseYouTube(link);
  return (
    <li style={{ display: 'block' }} id={`pick-${pick.n}`}>
      <b className="small">{pickTitle(pick)}</b>
      {pick.titleDe && <div className="small muted">Original (russisch): {title}</div>}
      <div className="row small" style={{ gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
        {pick.hard && <span className="pill warn">hart: 48 h vor dem Spiel nicht</span>}
        {(pick.kind || pick.checked) && <span className={`pill wrap${pick.gear ? '' : ' warn'}`}>{gearText(pick)}</span>}
      </div>
      {pick.content && <div className="small muted">Inhalt: {pick.content}</div>}
      {why && <div className="small muted">{why}</div>}
      {saved ? <div style={{ marginTop: 8 }}><VideoEmbed id={saved.id} start={saved.start} title={pickTitle(pick)} /></div> : (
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

/** Passende Videos aus Nicks Playlist für einen Plan, eine Beschwerde, eine Phase oder einen Bereich. */
export default function PlaylistPicks({ use, title = 'Passend aus deiner Playlist', note }: { use: string | string[]; title?: string; note?: string }) {
  const mine = useMyVideos();
  const list = picksFor(use);
  if (!mine || list.length === 0) return null;
  return (
    <div className="card">
      <h2>{title}</h2>
      {note && <p className="small" style={{ marginTop: 0 }}>{note}</p>}
      <ul className="list">{list.map((p) => <PickRow key={p.n} pick={p} mine={mine} />)}</ul>
      
    </div>
  );
}

/** Kompakte Videoliste (Cockpit): eingeklappt, je Video eine Zeile, Antippen öffnet das Video. */
export function CompactPicks({ use, title }: { use: string; title: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const list = picksFor(use).filter((p) => p.id);
  if (list.length === 0) return null;
  return (
    <details className="card">
      <summary><b>{title}</b> <span className="muted small">· {list.length} Videos</span></summary>
      <ul className="list" style={{ marginTop: 8 }}>{list.map((p) => (
        <li key={p.n} style={{ display: 'block' }}>
          <button className="linklike" style={{ textAlign: 'left', width: '100%', display: 'flex', gap: 8, alignItems: 'center', color: 'inherit', textDecoration: 'none' }} aria-expanded={open === p.n} onClick={() => setOpen(open === p.n ? null : p.n)}>
            <span style={{ flex: 1, minWidth: 0 }}><b className="small nowrap-label">{pickLabel(p)}</b><br /><span className="small muted">▶ {p.gear && p.gear.length ? p.gear.map((g) => GEAR_LABEL[g] ?? g).join(', ') : 'ohne Gerät'}</span></span>
            <span className="muted">{open === p.n ? '▴' : '▾'}</span>
          </button>
          {open === p.n && <div style={{ marginTop: 8 }}><VideoEmbed id={p.id!} title={pickTitle(p)} /></div>}
        </li>
      ))}</ul>
    </details>
  );
}
