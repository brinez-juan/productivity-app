import type { RoutineCheck, RoutineItem, RoutinePeriod } from '../types';
import type { DateKey } from './dates';

export interface RoutineProgress {
  done: number;
  total: number;
  complete: boolean;
}

export function routineProgress(items: RoutineItem[], checks: RoutineCheck[], period: RoutinePeriod, date: DateKey): RoutineProgress {
  const active = items.filter((i) => i.period === period && !i.archived);
  const checked = new Set(checks.filter((c) => c.date === date).map((c) => c.itemId));
  const done = active.filter((i) => i.id !== undefined && checked.has(i.id)).length;
  return { done, total: active.length, complete: active.length > 0 && done === active.length };
}

/** Rutina sugerida según la hora: antes de las 3 pm, la de mañana. */
export function periodForHour(hour: number): RoutinePeriod {
  return hour >= 4 && hour < 15 ? 'morning' : 'night';
}
