import type { DayContext } from './dayContext';
import { effectiveType } from './dayContext';
import type { EventType } from '../db/types';

export type SnackSituation = 'pre_match' | 'md_minus_1' | 'post' | 'pre_training' | 'rest';

/** Wählt die Snack-Situation des Tages (genau ein Snack pro Tag). */
export function snackSituation(ctx: DayContext, overrides?: Map<number, EventType>): SnackSituation {
  if (ctx.matchdayTag === 'MD') return 'pre_match';
  if (ctx.matchdayTag === 'MD-1' || ctx.matchdayTag === 'MD-2') return 'md_minus_1';
  if (ctx.matchdayTag === 'MD+1') return 'post';
  if (ctx.eventsToday.some((e) => effectiveType(e, overrides) === 'club_training')) return 'pre_training';
  return 'rest';
}
