import Dexie, { type Table } from 'dexie';
import type {
  CalendarEvent, EventOverride, Equipment, MuscleGroup, Profile, SyncStatus, Setting,
} from './types';

export class PerformanceDB extends Dexie {
  events!: Table<CalendarEvent, number>;
  eventOverrides!: Table<EventOverride, number>;
  equipment!: Table<Equipment, string>;
  muscleGroups!: Table<MuscleGroup, string>;
  profile!: Table<Profile, string>;
  syncStatus!: Table<SyncStatus, string>;
  settings!: Table<Setting, string>;

  constructor(name = 'football-performance') {
    super(name);
    // Version 1. Neue Tabellen (exercises, sessions, ...) kommen als version(2) mit Migration dazu.
    this.version(1).stores({
      events: '++id, source, externalUid, type, start',
      eventOverrides: '++id, eventId',
      equipment: 'id',
      muscleGroups: 'id, region',
      profile: 'id',
      syncStatus: 'id',
      settings: 'key',
    });
  }
}

export const db = new PerformanceDB();
