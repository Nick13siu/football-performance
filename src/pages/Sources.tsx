import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { EvidenceBadge } from '../ui/bits';

export default function Sources() {
  const sources = useLiveQuery(() => db.sources.toArray());
  if (!sources) return null;
  return (
    <>
      <p className="small muted">Jede Quelle ist mit Autor, Jahr und DOI bzw. offiziellem Link geprüft. Wo es keine direkte Studie gibt, ist das als Heuristik mit begrenzter Evidenz gekennzeichnet.</p>
      {sources.sort((a, b) => a.authors.localeCompare(b.authors)).map((s) => (
        <div className="card" key={s.id}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}><b className="small">{s.authors} ({s.year || 'o. J.'})</b><EvidenceBadge e={s.evidence} /></div>
          <p className="small" style={{ margin: '6px 0' }}>{s.title}. <span className="muted">{s.journal} · {s.type}</span></p>
          <p className="small muted" style={{ margin: '6px 0' }}>Stützt: {s.supports}</p>
          {(s.doi || s.url) && <a className="small" style={{ textDecoration: 'underline', color: 'var(--info)' }} href={s.doi ? `https://doi.org/${s.doi}` : s.url} target="_blank" rel="noreferrer">{s.doi ? `doi:${s.doi}` : s.url}</a>}
        </div>
      ))}
    </>
  );
}
