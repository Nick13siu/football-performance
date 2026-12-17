import { db as defaultDb, type PerformanceDB } from './db';
import equipment from '../../content/equipment.json';
import muscleGroups from '../../content/muscleGroups.json';
import exercises from '../../content/exercises.json';
import plans from '../../content/plans.json';
import sources from '../../content/sources.json';
import type { Equipment, MuscleGroup, Exercise, Plan, Source } from './types';

export const CONTENT_VERSION = 2;

/** Lädt Inhalte aus /content in die DB. Nutzerdaten (z. B. Equipment-Verfügbarkeit) bleiben erhalten. */
export async function seed(db: PerformanceDB = defaultDb) {
  const current = await db.settings.get('contentVersion');
  if (current && (current.value as number) >= CONTENT_VERSION) return;
  await db.transaction('rw', [db.equipment, db.muscleGroups, db.profile, db.syncStatus, db.settings, db.exercises, db.plans, db.sources], async () => {
    for (const e of equipment as Equipment[]) {
      const existing = await db.equipment.get(e.id);
      await db.equipment.put(existing ? { ...e, available: existing.available } : e);
    }
    await db.muscleGroups.bulkPut(muscleGroups as MuscleGroup[]);
    // Inhaltstabellen komplett ersetzen: Inhalte gehören der App, nicht dem Nutzer.
    await db.exercises.clear(); await db.exercises.bulkPut(exercises as Exercise[]);
    await db.plans.clear(); await db.plans.bulkPut(plans as Plan[]);
    await db.sources.clear(); await db.sources.bulkPut(sources as Source[]);
    if (!(await db.profile.get('me'))) {
      await db.profile.put({ id: 'me', name: '', level: 'Landesliga', goals: ['Physis', 'Hypertrophie', 'Explosivkraft', 'Verletzungsprävention'] });
    }
    if (!(await db.syncStatus.get('spielerplus'))) {
      await db.syncStatus.put({ id: 'spielerplus', importedCount: 0 });
    }
    await db.settings.put({ key: 'contentVersion', value: CONTENT_VERSION });
  });
}
