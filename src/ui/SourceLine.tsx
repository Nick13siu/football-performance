import { Link } from 'react-router-dom';
import sources from '../../content/sources.json';

type S = { id: string; authors: string; year: number; title: string };
const BY_ID = new Map((sources as S[]).map((s) => [s.id, s]));

/** Kurze Quellenzeile, z. B. „Quellen: NHS (o. J.), Mayo Clinic Staff (2023)“. */
export function sourceLabel(id: string) {
  if (id === 'heuristic') return 'Planungsregel der App';
  const s = BY_ID.get(id);
  return s ? `${s.authors.split(',')[0]}${s.authors.includes(',') ? ' et al.' : ''} (${s.year || 'o. J.'})` : id;
}

export default function SourceLine({ ids }: { ids: string[] }) {
  if (!ids.length) return null;
  return <div className="small muted" style={{ marginTop: 6 }}>Quellen: {ids.map(sourceLabel).join(' · ')} · <Link to="/sources" style={{ textDecoration: 'underline' }}>alle</Link></div>;
}
