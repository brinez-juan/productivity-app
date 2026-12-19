import type { SleepLog } from '../types';
import { addDays, toDateKey, type DateKey } from './dates';

export const DEFAULT_TARGET_HOURS = 8;

export type CompleteSleepLog = SleepLog & { wakeAt: number };

export function isComplete(log: SleepLog): log is CompleteSleepLog {
  return typeof log.wakeAt === 'number';
}

/** Minutos dormidos de una noche completa (0 si los datos están al revés). */
export function sleepMinutes(log: CompleteSleepLog): number {
  return Math.max(0, Math.round((log.wakeAt - log.bedAt) / 60_000));
}

export function sleepHours(log: CompleteSleepLog): number {
  return sleepMinutes(log) / 60;
}

/** Una noche pertenece al día en que despiertas. */
export function nightDate(log: CompleteSleepLog): DateKey {
  return toDateKey(new Date(log.wakeAt));
}

/** Noches completas cuyo día de despertar está en [from, to]. */
export function nightsBetween(logs: SleepLog[], from: DateKey, to: DateKey): CompleteSleepLog[] {
  return logs
    .filter(isComplete)
    .filter((l) => {
      const d = nightDate(l);
      return d >= from && d <= to;
    })
    .sort((a, b) => a.wakeAt - b.wakeAt);
}

export function averageHours(nights: CompleteSleepLog[]): number | null {
  if (nights.length === 0) return null;
  return nights.reduce((sum, n) => sum + sleepHours(n), 0) / nights.length;
}

/**
 * Minutos de la hora de acostarte medidos desde el mediodía, para que 11:30 pm (690)
 * y 12:30 am (750) queden cerca y no en extremos opuestos del día.
 */
export function bedtimeMinutesFromNoon(bedAt: number): number {
  const d = new Date(bedAt);
  const minutes = d.getHours() * 60 + d.getMinutes();
  return (minutes - 12 * 60 + 24 * 60) % (24 * 60);
}

function stdDev(values: number[]): number {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length);
}

/**
 * Consistencia del horario: desviación estándar (en minutos) de la hora de acostarte
 * y de la hora de despertar. Menos es mejor; null si hay menos de 2 noches.
 */
export function consistency(nights: CompleteSleepLog[]): { bedtimeSdMin: number; wakeSdMin: number } | null {
  if (nights.length < 2) return null;
  const bed = nights.map((n) => bedtimeMinutesFromNoon(n.bedAt));
  const wake = nights.map((n) => {
    const d = new Date(n.wakeAt);
    return d.getHours() * 60 + d.getMinutes();
  });
  return { bedtimeSdMin: Math.round(stdDev(bed)), wakeSdMin: Math.round(stdDev(wake)) };
}

/**
 * Deuda de sueño de los últimos 7 días que terminan en `endDate` (horas).
 * Suma (meta − dormido) de cada noche registrada; dormir de más repaga deuda,
 * pero el total nunca baja de 0. Las noches sin registro no se cuentan.
 */
export function weeklySleepDebt(logs: SleepLog[], endDate: DateKey, targetHours = DEFAULT_TARGET_HOURS): number {
  const nights = nightsBetween(logs, addDays(endDate, -6), endDate);
  const debt = nights.reduce((sum, n) => sum + (targetHours - sleepHours(n)), 0);
  return Math.max(0, Math.round(debt * 100) / 100);
}

/** Registro abierto ("Me voy a dormir" sin "Me desperté"), el más reciente. */
export function openSleep(logs: SleepLog[]): SleepLog | undefined {
  return logs.filter((l) => !isComplete(l)).sort((a, b) => b.bedAt - a.bedAt)[0];
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
