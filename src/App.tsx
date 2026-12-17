import { HashRouter, NavLink, Route, Routes, useLocation, useNavigate, Link } from 'react-router-dom';
import { Icon } from './ui/icons';
import Dashboard from './pages/Dashboard';
import Calendar from './pages/Calendar';
import Settings from './pages/Settings';
import SpielerPlus from './pages/SpielerPlus';
import Placeholder from './pages/Placeholder';

const TABS = [
  { to: '/', label: 'Cockpit', icon: Icon.home, title: 'Performance-Cockpit' },
  { to: '/training', label: 'Training', icon: Icon.train, title: 'Training' },
  { to: '/nutrition', label: 'Ernährung', icon: Icon.food, title: 'Ernährung' },
  { to: '/mobility', label: 'Mobility', icon: Icon.mobility, title: 'Mobility & Stretching' },
  { to: '/health', label: 'Gesundheit', icon: Icon.health, title: 'Gesundheit & Regeneration' },
  { to: '/matchday', label: 'Spieltag', icon: Icon.match, title: 'Spieltagsroutine' },
];
const SUB: Record<string, string> = { '/calendar': 'Wochenkalender', '/settings': 'Einstellungen', '/settings/spielerplus': 'SpielerPlus' };

function Topbar() {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const tab = TABS.find((t) => t.to === pathname);
  const title = tab?.title ?? SUB[pathname] ?? '';
  return (
    <header className="topbar">
      <div className="row">
        {!tab && <button className="iconbtn" aria-label="Zurück" onClick={() => nav(-1)}><Icon.back /></button>}
        <div><div className="eyebrow">Football Performance</div><h1>{title}</h1></div>
      </div>
      {tab && <div className="row" style={{ gap: 8 }}>
        <Link className="iconbtn" to="/calendar" aria-label="Kalender"><Icon.calendar /></Link>
        <Link className="iconbtn" to="/settings" aria-label="Einstellungen"><Icon.settings /></Link>
      </div>}
    </header>
  );
}

export default function App() {
  return (
    <HashRouter>
      <div className="app">
        <Topbar />
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/training" element={<Placeholder title="Training" step="Schritt 5 (Trainingsdatenbank und -steuerung)" />} />
          <Route path="/nutrition" element={<Placeholder title="Ernährung" step="Schritt 6" />} />
          <Route path="/mobility" element={<Placeholder title="Mobility" step="Schritt 6" />} />
          <Route path="/health" element={<Placeholder title="Gesundheit" step="Schritt 6" />} />
          <Route path="/matchday" element={<Placeholder title="Spieltag" step="Schritt 6" />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/settings/spielerplus" element={<SpielerPlus />} />
        </Routes>
      </div>
      <nav className="nav"><div className="nav-inner">
        {TABS.map(({ to, label, icon: I }) => <NavLink key={to} to={to} end><I />{label}</NavLink>)}
      </div></nav>
    </HashRouter>
  );
}
