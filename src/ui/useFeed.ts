import { useClock } from './useClock';
import { workoutKind } from '../engine/weekPlan';
import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { EventType } from '../db/types';
import news from '../../content/news.json';
import pushPlan from '../../content/pushPlan.json';
import { loadEvents } from './loadEvents';
import { loadPrefs, weeklyTarget } from './useTrainingPrefs';
import { isVacationActive, loadVacation } from './useVacation';
import { daysSinceBackup } from '../db/backup';
import { unratedTeamEvents } from '../engine/load';
import { openEntries, type OpenEntry } from '../engine/openEntries';
import { weekProgress, weekStart } from '../engine/motivation';
import { detectPhase, resolvePhase } from '../engine/phase';
import { dateKey } from '../engine/readiness';
import { loadInbox, type InboxMessage } from './inbox';
import { loadGarmin, loadImported, openActivities } from '../garmin/sync';

export interface FeedTask extends OpenEntry { prio: number }
export interface NewsItem { id: string; date: string; title: string; text: string; to: string }

/** Ab so vielen Stunden gilt der Kalender als veraltet (Workflow läuft alle 2 h; GitHub stoppt Zeitpläne nach 60 Tagen ohne Repo-Aktivität). */
export const STALE_HOURS = 12;
export const calendarAgeHours = (dataTime: string | undefined, now = new Date()) => (dataTime ? Math.floor((now.getTime() - Date.parse(dataTime)) / 3600e3) : undefined);

/** Alle Aufgaben für Glocke und Cockpit. */
export async function loadTasks(now = new Date()): Promise<FeedTask[]> {
  const [events, loads, overrides, vac, profile, pace, lastTest, checkin, workouts, prefs, backup, nData] = await Promise.all([
    loadEvents(), db.teamLoads.toArray(), db.eventOverrides.toArray(), loadVacation(), db.profile.get('me'), db.settings.get('paceBase'),
    db.testResults.orderBy('date').reverse().first(), db.checkins.get(dateKey(now)), db.workouts.toArray(), loadPrefs(), daysSinceBackup(),
    db.checkins.count(),
  ]);
  const ov = new Map<number, EventType>();
  overrides.forEach((o) => o.typeOverride && ov.set(o.eventId, o.typeOverride));
  const vacation = isVacationActive(vac);
  const phase = detectPhase(events, now, ov).phase;
  const base = openEntries({ now, checkinToday: !!checkin, unratedTeamEvents: unratedTeamEvents(events, loads, now, ov, vac).length, profile: profile ?? undefined, paceBase: !!pace?.value, lastTestDate: lastTest?.date, vacation, inBreak: phase === 'break' });
  const tasks: FeedTask[] = base.map((e, i) => ({ ...e, prio: i }));
  const today = dateKey(now);
  const matchToday = events.find((e) => !e.cancelled && (ov.get(e.id!) ?? e.type) === 'match' && dateKey(new Date(e.start)) === today);
  if (matchToday) tasks.unshift({ id: 'matchday', text: `Heute Spiel: ${matchToday.title}. Ablauf, Packliste, Trinken`, to: '/matchday', label: 'Spieltag', prio: -1 });
  const testDue = (pushPlan.testDates as string[]).find((d) => d <= today && (!lastTest || lastTest.date < d) && (Date.parse(today) - Date.parse(d)) / 864e5 <= 7);
  if (testDue && !tasks.some((t) => t.id === 'tests')) tasks.push({ id: 'tests', text: `Testtag (${new Date(testDue + 'T12:00').toLocaleDateString('de-DE')}): Tests machen und eintragen`, to: '/progress?focus=tests', label: 'Tests', prio: 5 });
  const daysSinceTest = lastTest ? (Date.parse(today) - Date.parse(lastTest.date)) / 864e5 : Infinity;
  if (phase === 'prep' && daysSinceTest > 28 && !tasks.some((t) => t.id === 'tests')) tasks.push({ id: 'tests', text: 'Vorbereitung läuft: Eingangstests machen, damit du am Ende vergleichen kannst', to: '/progress?focus=tests', label: 'Tests', prio: 5 });
  if (!vacation && phase !== 'break') {
    const mon = weekStart(now);
    const prehab = workouts.filter((w) => w.finishedAt && new Date(w.finishedAt) >= mon && workoutKind(w) === 'prehab').length;
    if (!prehab && now.getDay() !== 0) tasks.push({ id: 'fifa', text: 'Prehab diese Woche offen (15 Min)', to: '/training/plan/knee_thigh', label: 'Prehab', prio: 7 });
    const p = weekProgress(workouts, weeklyTarget(prefs, resolvePhase(prefs.phase, events, now, ov, vacation).phase), now);
    if (p.done < p.target) tasks.push({ id: 'goal', text: `Wochenziel ${p.done}/${p.target} Zusatzeinheiten`, to: '/training/week?focus=goal', label: 'Ziel', prio: 8 });
  }
  // Wochen-Briefing: So ab 16 Uhr und Mo, wenn Vereinstrainings der nächsten 7 Tage noch ohne erwartete Intensität sind.
  if (!vacation && ((now.getDay() === 0 && now.getHours() >= 16) || now.getDay() === 1)) {
    const until = now.getTime() + 7 * 864e5;
    const exp = new Set(overrides.filter((o) => o.expected).map((o) => o.eventId));
    const rated = new Set(loads.map((l) => l.eventId));
    const open = events.filter((e) => !e.cancelled && e.id != null && (ov.get(e.id) ?? e.type) === 'club_training' && new Date(e.start).getTime() > now.getTime() && new Date(e.start).getTime() <= until && !exp.has(e.id) && !rated.has(e.id)).length;
    if (open) tasks.push({ id: 'briefing', text: `Wochen-Briefing: wie hart werden ${open === 1 ? 'das Vereinstraining' : `die ${open} Vereinstrainings`}? (20 Sek.)`, to: '/training/week?focus=briefing', label: 'Briefing', prio: 3 });
  }
  const garminOpen = openActivities(await loadGarmin(), await loadImported(), now).length;
  if (garminOpen) tasks.push({ id: 'garmin', text: `${garminOpen} neue Garmin-Aktivität${garminOpen === 1 ? '' : 'en'} übernehmen oder ignorieren`, to: '/training/log?focus=garmin', label: 'Garmin', prio: 4 });
  const sync = await db.syncStatus.get('spielerplus');
  const age = calendarAgeHours(sync?.dataTime, now);
  if (age != null && age >= STALE_HOURS) tasks.push({ id: 'stale', text: `Kalender-Daten sind ${age >= 48 ? `${Math.floor(age / 24)} Tage` : `${age} h`} alt: automatischer Abruf prüfen`, to: '/settings/spielerplus', label: 'Prüfen', prio: 2 });
  if ((nData > 0 || workouts.length > 0) && (backup == null || backup >= 30)) tasks.push({ id: 'backup', text: backup == null ? 'Noch kein Backup gespeichert' : `Letztes Backup vor ${backup} Tagen`, to: '/settings?focus=data', label: 'Sichern', prio: 9 });
  return tasks.sort((a, b) => a.prio - b.prio);
}

/** Glocke: Aufgaben, Neuigkeiten der App und empfangene Push-Mitteilungen. */
export function useFeed() {
  const clock = useClock();
  const tasks = useLiveQuery(() => loadTasks(), [clock]);
  const read = useLiveQuery(async () => new Set(((await db.settings.get('newsRead'))?.value as string[] | undefined) ?? []), []);
  const [inbox, setInbox] = useState<InboxMessage[]>([]);
  useEffect(() => {
    const load = () => { loadInbox().then(setInbox); };
    load();
    const t = window.setInterval(load, 30000);
    const vis = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('inbox-changed', load);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', vis); window.removeEventListener('inbox-changed', load); };
  }, []);
  const items = news as NewsItem[];
  const unreadNews = read ? items.filter((n) => !read.has(n.id)) : [];
  const unreadInbox = inbox.filter((m) => !m.read);
  return { tasks: tasks ?? [], news: items, read: read ?? new Set<string>(), inbox, count: (tasks?.length ?? 0) + unreadNews.length + unreadInbox.length, ready: !!tasks && !!read };
}

export async function markNewsRead() {
  await db.settings.put({ key: 'newsRead', value: (news as NewsItem[]).map((n) => n.id) });
}
