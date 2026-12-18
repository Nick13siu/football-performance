import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { markNewsRead, useFeed } from '../ui/useFeed';
import { markInboxRead, routeOf } from '../ui/inbox';

const when = (iso: string) => new Date(iso).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Glocke: Aufgaben, Mitteilungen und Neuigkeiten. Jeder Eintrag führt direkt zur passenden Stelle. */
export default function Inbox() {
  const f = useFeed();
  const nav = useNavigate();
  // Beim Verlassen als gelesen markieren, damit „neu“ beim Ansehen noch sichtbar ist.
  useEffect(() => () => { markNewsRead(); markInboxRead().then(() => window.dispatchEvent(new Event('inbox-changed'))); }, []);
  if (!f.ready) return null;
  const Row = ({ title, text, to, isNew, meta }: { title: string; text?: string; to: string; isNew?: boolean; meta?: string }) => (
    <li style={{ cursor: 'pointer', alignItems: 'flex-start' }} onClick={() => nav(to)} role="link" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') nav(to); }}>
      <div style={{ flex: 1 }}>
        <div className="small"><b>{title}</b>{isNew && <span className="pill accent" style={{ marginLeft: 6 }}>neu</span>}</div>
        {text && <div className="small muted">{text}</div>}
        {meta && <div className="small muted" style={{ opacity: 0.7 }}>{meta}</div>}
      </div>
      <span className="muted" aria-hidden="true">›</span>
    </li>
  );
  return (
    <>
      <div className="card">
        <h2>Zu erledigen <span className="small muted">{f.tasks.length}</span></h2>
        {f.tasks.length ? <ul className="list">{f.tasks.map((t) => <Row key={t.id} title={t.text} to={t.to} />)}</ul> : <p className="small muted" style={{ margin: 0 }}>Alles erledigt.</p>}
      </div>
      <div className="card">
        <h2>Mitteilungen</h2>
        {f.inbox.length ? <ul className="list">{f.inbox.slice(0, 30).map((m) => <Row key={m.id} title={m.title} text={m.body} to={routeOf(m.url)} isNew={!m.read} meta={when(m.at)} />)}</ul>
          : <p className="small muted" style={{ margin: 0 }}>Noch keine. Push-Mitteilungen erscheinen hier, sobald sie auf diesem Gerät angekommen sind.</p>}
      </div>
      <div className="card">
        <h2>Neu in ELEVENX</h2>
        <ul className="list">{f.news.map((n) => <Row key={n.id} title={n.title} text={n.text} to={n.to} isNew={!f.read.has(n.id)} meta={new Date(n.date + 'T12:00').toLocaleDateString('de-DE')} />)}</ul>
      </div>
    </>
  );
}
