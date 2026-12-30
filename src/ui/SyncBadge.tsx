import { Link } from 'react-router-dom';
import { useLiveSync } from '../db/autoSync';

const TEXT = { off: 'Abgleich aus', syncing: 'Gleicht ab …', ok: 'Synchron', offline: 'Offline', error: 'Abgleich-Fehler' } as const;

/** iPad-Seitenleiste: Stand des Abgleichs auf einen Blick, tippen öffnet die Einstellung. */
export default function SyncBadge() {
  const { phase, at } = useLiveSync();
  const time = at && phase !== 'off' ? new Date(at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '';
  return (
    <Link to="/settings?focus=sync" className={`sync-badge ${phase}`} aria-label={`${TEXT[phase]}${time ? `, Stand ${time}` : ''}`}>
      <i aria-hidden="true" /><span>{TEXT[phase]}{time && <small>{time} Uhr</small>}</span>
    </Link>
  );
}
