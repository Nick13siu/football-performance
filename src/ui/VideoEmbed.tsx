import { useEffect, useState } from 'react';

export function useOnline() {
  const [on, setOn] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const up = () => setOn(true), down = () => setOn(false);
    window.addEventListener('online', up); window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  return on;
}

/** YouTube-Video erst nach Tippen laden (spart Daten, keine Cookies vorab: youtube-nocookie). */
export default function VideoEmbed({ id, start, title }: { id: string; start?: number; title?: string | null }) {
  const [on, setOn] = useState(false);
  const online = useOnline();
  const watch = `https://www.youtube.com/watch?v=${id}${start ? `&t=${start}s` : ''}`;
  return (
    <div style={{ marginBottom: 12 }}>
      <div className="video">
        {!online ? (
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 16, textAlign: 'center', background: 'var(--surface-2)' }}>
            <div className="small"><b>Offline: Video nicht verfügbar.</b><br />YouTube-Videos lassen sich nicht in der App speichern. Die Animation und die Ausführungshinweise der Übungen funktionieren auch ohne Netz.</div>
          </div>
        ) : on ? (
          <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1${start ? `&start=${start}` : ''}`} title={title ?? 'Video'} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
        ) : (
          <button onClick={() => setOn(true)} style={{ all: 'unset', cursor: 'pointer', position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: `center / cover no-repeat url(https://i.ytimg.com/vi/${id}/hqdefault.jpg)` }} aria-label="Video abspielen">
            <span style={{ width: 64, height: 44, borderRadius: 12, background: 'rgba(0,0,0,.75)', display: 'grid', placeItems: 'center' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z" /></svg>
            </span>
          </button>
        )}
      </div>
      <div className="row small muted" style={{ justifyContent: 'space-between' }}>
        <span>{title ?? 'YouTube-Video'}{start ? ` · ab ${Math.floor(start / 60)}:${String(start % 60).padStart(2, '0')}` : ''}</span>
        <a href={watch} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', whiteSpace: 'nowrap' }}>In YouTube öffnen</a>
      </div>
    </div>
  );
}
