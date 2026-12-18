import Dexie, { type Table } from 'dexie';
import type {
  CalendarEvent, EventOverride, Equipment, MuscleGroup, Profile, SyncStatus, Setting,
  Exercise, Plan, Source, Workout, SetLog, RunPlan, CheckIn, TestResult, TeamLoad, MyRecipe,
} from './types';

export class PerformanceDB extends Dexie {
  events!: Table<CalendarEvent, number>;
  eventOverrides!: Table<EventOverride, number>;
  equipment!: Table<Equipment, string>;
  muscleGroups!: Table<MuscleGroup, string>;
  profile!: Table<Profile, string>;
  syncStatus!: Table<SyncStatus, string>;
  settings!: Table<Setting, string>;
  exercises!: Table<Exercise, string>;
  plans!: Table<Plan, string>;
  sources!: Table<Source, string>;
  workouts!: Table<Workout, number>;
  setLogs!: Table<SetLog, number>;
  runPlans!: Table<RunPlan, string>;
  checkins!: Table<CheckIn, string>;
  testResults!: Table<TestResult, number>;
  teamLoads!: Table<TeamLoad, number>;
  myRecipes!: Table<MyRecipe, number>;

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
    this.version(2).stores({
      exercises: 'id, *primary, *equipment',
      plans: 'id, method',
      sources: 'id',
      workouts: '++id, startedAt, planId',
      setLogs: '++id, workoutId, exerciseId, [exerciseId+workoutId]',
    });
    this.version(3).stores({ runPlans: 'id' });
    this.version(4).stores({ checkins: 'date' });
    this.version(5).stores({ testResults: '++id, testId, date' });
    this.version(6).stores({ teamLoads: 'eventId, date' });
    this.version(7).stores({ myRecipes: '++id, title, *tags, createdAt' });
  }
}

export const db = new PerformanceDB();
