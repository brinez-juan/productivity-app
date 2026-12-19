import type { Habit, HabitLog } from '../types';
import { addDays, dateRange, type DateKey } from './dates';

/** Total registrado por día para un hábito. */
export function dailyTotals(logs: HabitLog[], habitId?: number): Map<DateKey, number> {
  const totals = new Map<DateKey, number>();
  for (const log of logs) {
    if (habitId !== undefined && log.habitId !== habitId) continue;
    totals.set(log.date, (totals.get(log.date) ?? 0) + log.amount);
  }
  return totals;
}

/**
 * ¿El día cuenta como logrado?
 * - Hábito bueno: llegaste a la meta.
 * - Hábito malo: te quedaste en el límite o debajo (cero también cuenta).
 */
export function isDayAchieved(habit: Pick<Habit, 'kind' | 'target'>, total: number): boolean {
  return habit.kind === 'good' ? total >= habit.target : total <= habit.target;
}

/**
 * Racha actual en días.
 * Hoy todavía no termina: si hoy no se ha logrado (bueno sin meta cumplida),
 * la racha se cuenta hasta ayer y no se rompe. Para un hábito malo, hoy cuenta
 * mientras sigas dentro del límite; si ya lo pasaste, la racha es 0.
 */
export function currentStreak(habit: Habit, logs: HabitLog[], today: DateKey): number {
  const totals = dailyTotals(logs, habit.id);
  const achieved = (day: DateKey) => isDayAchieved(habit, totals.get(day) ?? 0);

  let day = today;
  if (!achieved(today)) {
    if (habit.kind === 'bad') return 0;
    day = addDays(today, -1);
  }
  let streak = 0;
  while (day >= habit.createdOn && achieved(day)) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

/** Mejor racha histórica desde que se creó el hábito hasta hoy. */
export function bestStreak(habit: Habit, logs: HabitLog[], today: DateKey): number {
  const totals = dailyTotals(logs, habit.id);
  let best = 0;
  let run = 0;
  for (const day of dateRange(habit.createdOn, today)) {
    if (isDayAchieved(habit, totals.get(day) ?? 0)) {
      run++;
      best = Math.max(best, run);
    } else if (day !== today || habit.kind === 'bad') {
      run = 0;
    }
  }
  return best;
}

/** Días sin ningún registro de un hábito malo (desde que se creó, hasta hoy inclusive). */
export function cleanDays(habit: Habit, logs: HabitLog[], today: DateKey): number {
  const totals = dailyTotals(logs, habit.id);
  return dateRange(habit.createdOn, today).filter((d) => (totals.get(d) ?? 0) === 0).length;
}

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatCell {
  date: DateKey;
  total: number;
  level: HeatLevel;
  achieved: boolean;
  future: boolean;
  beforeStart: boolean;
}

/**
 * Celdas del heatmap. Para hábitos buenos, la intensidad sube con el avance hacia
 * la meta; para hábitos malos, sube mientras más lejos estés del límite (más limpio = más verde).
 */
export function heatmap(habit: Habit, logs: HabitLog[], days: DateKey[], today: DateKey): HeatCell[] {
  const totals = dailyTotals(logs, habit.id);
  return days.map((date) => {
    const total = totals.get(date) ?? 0;
    const future = date > today;
    const beforeStart = date < habit.createdOn;
    const achieved = !future && !beforeStart && isDayAchieved(habit, total);
    let level: HeatLevel = 0;
    if (!future && !beforeStart) {
      if (habit.kind === 'good') {
        const ratio = habit.target > 0 ? total / habit.target : total > 0 ? 1 : 0;
        level = ratio <= 0 ? 0 : ratio < 0.34 ? 1 : ratio < 0.67 ? 2 : ratio < 1 ? 3 : 4;
      } else if (achieved) {
        const ratio = habit.target > 0 ? total / habit.target : total > 0 ? 1 : 0;
        level = total === 0 ? 4 : ratio <= 0.5 ? 3 : ratio < 1 ? 2 : 1;
      }
    }
    return { date, total, level, achieved, future, beforeStart };
  });
}

/** Texto corto de progreso: "3 / 8 vasos" o "2 de 5 cigarros (límite)". */
export function progressLabel(habit: Habit, total: number): string {
  return habit.kind === 'good'
    ? `${formatAmount(total)} / ${formatAmount(habit.target)} ${habit.unit}`
    : `${formatAmount(total)} de ${formatAmount(habit.target)} ${habit.unit} (límite)`;
}

export function formatAmount(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
}
