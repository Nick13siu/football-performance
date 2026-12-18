import { describe, it, expect } from 'vitest';
import { appKindOf, findNumber, summarizeGarmin } from '../src/garmin/extract';
import { openActivities } from '../src/garmin/sync';

// Beispielantworten mit erfundenen Werten. Die Struktur ist angenommen, weil Garmin die Antwortfelder nicht offen dokumentiert.
describe('Garmin Personal API', () => {
  it('findet Werte tolerant in verschachtelten Antworten', () => {
    expect(findNumber({ heartRate: { restingValue: 52 } }, /heartRate\.resting(Value)?$/)).toBe(52);
    expect(findNumber({ a: { b: { lastNightAvg: 61 } } }, /lastNightAvg$/)).toBe(61);
  });
  it('kürzt Schlaf, Ruhepuls, HRV und Aktivitäten', () => {
    const d = summarizeGarmin({
      sleep: [{ calendarDate: '2026-12-18', dailySleepDTO: { sleepTimeSeconds: 27900 } }],
      summaries: { data: [{ calendarDate: '2026-12-18', heartRate: { restingValue: 51 } }, { calendarDate: '2026-12-17', restingHeartRate: 999 }] },
      hrv: { hrvSummaries: [{ calendarDate: '2026-12-18', lastNightAvg: 64 }] },
      activities: [
        { activityId: 1, activityName: 'Ellerbek Laufen', activityType: { typeKey: 'running' }, startTimeLocal: '2026-12-17 17:05:00', duration: 2710, distance: 8030, averageHR: 151, maxHR: 176 },
        { activityId: 2, activityType: { typeKey: 'soccer' }, startTimeLocal: '2026-12-16 19:00:00', duration: 5400 },
        { activityName: 'ohne ID', duration: 100 },
      ],
    });
    expect(d.days.find((x) => x.date === '2026-12-18')).toEqual({ date: '2026-12-18', sleepH: 8, restingHr: 51, hrv: 64 });
    expect(d.days.find((x) => x.date === '2026-12-17')?.restingHr).toBeUndefined();
    expect(d.activities).toHaveLength(2);
    expect(d.activities[0]).toMatchObject({ id: '1', start: '2026-12-17T17:05:00', minutes: 45, km: 8.03, avgHr: 151, maxHr: 176 });
    expect(appKindOf(d.activities[1].type).kind).toBe('football');
  });
  it('zeigt nur nicht übernommene Aktivitäten der letzten 14 Tage', () => {
    const data = summarizeGarmin({ activities: [
      { activityId: 1, activityType: { typeKey: 'running' }, startTimeLocal: '2026-12-17 17:00:00', duration: 1800 },
      { activityId: 2, activityType: { typeKey: 'running' }, startTimeLocal: '2026-11-20 17:00:00', duration: 1800 },
      { activityId: 3, activityType: { typeKey: 'cycling' }, startTimeLocal: '2026-12-15 17:00:00', duration: 1800 },
    ] });
    const open = openActivities({ data }, new Set(['3']), new Date('2026-12-18T12:00'));
    expect(open.map((a) => a.id)).toEqual(['1']);
  });
  it('leere oder unbekannte Antworten brechen nicht', () => {
    const d = summarizeGarmin({ sleep: undefined, summaries: 'x', hrv: null, activities: { foo: 1 } });
    expect(d.days).toEqual([]);
    expect(d.notes.length).toBe(2);
  });
});
