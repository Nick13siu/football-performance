import { useEffect } from 'react';
import type React from 'react';
import AnimGallery from './pages/AnimGallery';
import Videos from './pages/training/Videos';
import Nutrition from './pages/Nutrition';
import Mobility from './pages/Mobility';
import UpdateBanner from './ui/UpdateBanner';
import { useFeed } from './ui/useFeed';
import Inbox from './pages/Inbox';
import { HashRouter, NavLink, Route, Routes, useLocation, useNavigate, useNavigationType, Link } from 'react-router-dom';
import { Icon } from './ui/icons';
import Dashboard from './pages/Dashboard';
import Calendar from './pages/Calendar';
import Settings from './pages/Settings';
import SpielerPlus from './pages/SpielerPlus';
import Health from './pages/Health';
import SymptomDetail from './pages/SymptomDetail';
import Matchday from './pages/Matchday';
import Guide from './pages/Guide';
import Features from './pages/Features';
import SnackDetail from './pages/SnackDetail';
import MyRecipes from './pages/MyRecipes';
import MyRecipeDetail from './pages/MyRecipeDetail';
import MyRecipeEdit from './pages/MyRecipeEdit';
import Regions from './pages/training/Regions';
import MuscleExercises from './pages/training/MuscleExercises';
import ExerciseDetail from './pages/training/ExerciseDetail';
import Plans from './pages/training/Plans';
import Week from './pages/training/Week';
import Progress from './pages/Progress';
import Summary from './pages/Summary';
import HealthReport from './pages/HealthReport';
import PlanDetail from './pages/training/PlanDetail';
import Diy from './pages/training/Diy';
import DiyAuto from './pages/training/DiyAuto';
import Workout from './pages/training/Workout';
import History from './pages/training/History';
import Sources from './pages/Sources';
import Running from './pages/training/Running';
import RunPlanDetail from './pages/training/RunPlanDetail';
import LogActivity from './pages/training/LogActivity';
import PullToRefresh from './ui/PullToRefresh';
import SyncBadge from './ui/SyncBadge';

const TABS = [
  { to: '/', label: 'Cockpit', icon: Icon.home, title: 'Cockpit', area: 'home' },
  { to: '/training', label: 'Training', icon: Icon.train, title: 'Training', area: 'training' },
  { to: '/nutrition', label: 'Ernährung', icon: Icon.food, title: 'Ernährung', area: 'nutrition' },
  { to: '/mobility', label: 'Mobility', icon: Icon.mobility, title: 'Mobility & Stretching', area: 'mobility' },
  { to: '/health', label: 'Gesundheit', icon: Icon.health, title: 'Gesundheit & Regeneration', area: 'health' },
  { to: '/matchday', label: 'Spieltag', icon: Icon.match, title: 'Spieltagsroutine', area: 'match' },
];
/** Farbbereich zur aktuellen Seite: jede Rubrik hat ihre eigene Akzentfarbe. */
export const areaOf = (p: string) => p === '/' ? 'home' : p.startsWith('/training') || p.startsWith('/progress') ? 'training' : p.startsWith('/nutrition') ? 'nutrition' : p.startsWith('/mobility') ? 'mobility' : p.startsWith('/health') ? 'health' : p.startsWith('/matchday') ? 'match' : 'other';
function AreaColor() {
  const { pathname } = useLocation();
  useEffect(() => { document.documentElement.dataset.area = areaOf(pathname); }, [pathname]);
  return null;
}
/** Neue Seite immer oben öffnen; beim Zurückgehen (POP) bleibt die alte Position. */
function ScrollTop() {
  const { pathname, search } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    const focus = new URLSearchParams(search).get('focus');
    if (!focus) { if (type !== 'POP') window.scrollTo(0, 0); return; }
    // Ziel-Abschnitt anspringen, sobald er geladen ist (Daten kommen asynchron).
    let tries = 0;
    const t = window.setInterval(() => {
      const el = document.getElementById(focus);
      if (el || ++tries > 30) {
        window.clearInterval(t);
        if (el instanceof HTMLDetailsElement) el.open = true;
        if (el) { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -12); el.classList.add('flash'); window.setTimeout(() => el.classList.remove('flash'), 1600); }
        else window.scrollTo(0, 0);
      }
    }, 100);
    return () => window.clearInterval(t);
  }, [pathname, search, type]);
  return null;
}
const SUB: Record<string, string> = { '/calendar': 'Wochenkalender', '/inbox': 'Mitteilungen', '/settings': 'Einstellungen', '/settings/spielerplus': 'SpielerPlus', '/sources': 'Quellen', '/guide': 'So nutzt du ELEVENX', '/features': 'Funktionsübersicht', '/progress': 'Tests & Ziele', '/progress/year': 'Jahresbilanz', '/health/report': 'Kurzbericht', '/training/plans': 'Training', '/training/week': 'Training', '/training/history': 'Training', '/training/run': 'Training', '/training/log': 'Nachtragen' };
const subTitle = (p: string) => SUB[p] ?? (p.startsWith('/training/muscle') ? 'Übungen' : p.startsWith('/training/exercise') ? 'Übung' : p.startsWith('/training/plan') ? 'Trainingsplan' : p.startsWith('/training/workout') ? 'Training' : p.startsWith('/training/run/') ? 'Laufplan' : p.startsWith('/health/') ? 'Gesundheit' : p.startsWith('/nutrition/recipes') ? 'Rezepte' : p.startsWith('/nutrition/') ? 'Snack' : '');
const TOP_LEVEL = ['/training/week', '/training/plans', '/training/history', '/training/run'];

function Bell() {
  const { count } = useFeed();
  return (
    <Link className="iconbtn bell" to="/inbox" aria-label={`Mitteilungen und Aufgaben${count ? `, ${count} offen` : ''}`}>
      <Icon.bell />{count > 0 && <span className="badge">{count > 9 ? '9+' : count}</span>}
    </Link>
  );
}

function Topbar() {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const tab = TABS.find((t) => t.to === pathname);
  const title = tab?.title ?? subTitle(pathname);
  const top = !!tab || TOP_LEVEL.includes(pathname);
  return (
    <header className="topbar">
      <div className="row">
        {!top && <button className="iconbtn" aria-label="Zurück" onClick={() => nav(-1)}><Icon.back /></button>}
        <div><div className="eyebrow">ELEVENX</div><h1>{title}</h1></div>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <Bell />
        {top && <><Link className="iconbtn" to="/calendar" aria-label="Kalender"><Icon.calendar /></Link>
        <Link className="iconbtn" to="/settings" aria-label="Einstellungen"><Icon.settings /></Link></>}
      </div>
    </header>
  );
}

export default function App() {
  return (
    <HashRouter>
      <AreaColor />
      <ScrollTop />
      <PullToRefresh />
      <div className="app">
        <Topbar />
        <UpdateBanner />
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/training" element={<Regions />} />
          <Route path="/training/plans" element={<Plans />} />
          <Route path="/training/week" element={<Week />} />
          <Route path="/progress" element={<Progress />} />
          <Route path="/progress/year" element={<Summary />} />
          <Route path="/training/history" element={<History />} />
          <Route path="/training/muscle/:id" element={<MuscleExercises />} />
          <Route path="/training/exercise/:id" element={<ExerciseDetail />} />
          <Route path="/training/plan/:id" element={<PlanDetail />} />
          <Route path="/training/diy" element={<DiyAuto />} />
          <Route path="/training/diy/:kind" element={<Diy />} />
          <Route path="/training/workout/:id" element={<Workout />} />
          <Route path="/sources" element={<Sources />} />
          <Route path="/training/run" element={<Running />} />
          <Route path="/training/run/:id" element={<RunPlanDetail />} />
          <Route path="/training/log" element={<LogActivity />} />
          <Route path="/dev/anims" element={<AnimGallery />} />
          <Route path="/training/videos" element={<Videos />} />
          <Route path="/nutrition" element={<Nutrition />} />
          <Route path="/mobility" element={<Mobility />} />
          <Route path="/health" element={<Health />} />
          <Route path="/health/report" element={<HealthReport />} />
          <Route path="/health/:id" element={<SymptomDetail />} />
          <Route path="/matchday" element={<Matchday />} />
          <Route path="/guide" element={<Guide />} />
          <Route path="/features" element={<Features />} />
          <Route path="/nutrition/snack/:id" element={<SnackDetail />} />
          <Route path="/nutrition/recipes" element={<MyRecipes />} />
          <Route path="/nutrition/recipes/new" element={<MyRecipeEdit />} />
          <Route path="/nutrition/recipes/:id" element={<MyRecipeDetail />} />
          <Route path="/nutrition/recipes/:id/edit" element={<MyRecipeEdit />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/inbox" element={<Inbox />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/settings/spielerplus" element={<SpielerPlus />} />
          <Route path="*" element={<div className="card" data-notfound="1"><h2>Seite nicht gefunden</h2><p className="small">Dieser Link führt ins Leere. Bitte gib mir Bescheid, wo du ihn gefunden hast.</p><Link className="btn primary" to="/">Zum Cockpit</Link></div>} />
        </Routes>
      </div>
      <nav className="nav">
        <div className="nav-brand"><img src="./icon-192.png" alt="" width="40" height="40" /><b>ELEVENX</b></div>
        <div className="nav-inner">
        {TABS.map(({ to, label, icon: I, area }) => <NavLink key={to} to={to} end={to === '/'} style={{ '--c': `var(--c-${area})` } as React.CSSProperties}><I />{label}</NavLink>)}
        </div>
        <SyncBadge />
      </nav>
    </HashRouter>
  );
}
