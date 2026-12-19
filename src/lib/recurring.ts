import type { Frequency, Recurring, Transaction } from '../types';
import { addDays, daysInMonth, fromDateKey, toDateKey, type DateKey } from './dates';

/** Siguiente fecha según la frecuencia. Mensual/anual respetan el día ancla (31 → 28/29 → 31). */
export function nextOccurrence(date: DateKey, frequency: Frequency, anchorDay: number): DateKey {
  const d = fromDateKey(date);
  if (frequency === 'weekly') return addDays(date, 7);
  const monthsToAdd = frequency === 'monthly' ? 1 : 12;
  const target = new Date(d.getFullYear(), d.getMonth() + monthsToAdd, 1);
  const day = Math.min(anchorDay, daysInMonth(target.getFullYear(), target.getMonth()));
  return toDateKey(new Date(target.getFullYear(), target.getMonth(), day));
}

export interface GenerationResult {
  transactions: Transaction[];
  nextDate: DateKey;
}

/**
 * Genera todas las transacciones vencidas (fecha <= hoy) de un recurrente y devuelve
 * la nueva próxima fecha. Es puro: quien lo llama guarda ambas cosas juntas.
 * `maxOccurrences` evita bucles infinitos si la fecha es absurda.
 */
export function generateDue(rec: Recurring, today: DateKey, now = Date.now(), maxOccurrences = 400): GenerationResult {
  const transactions: Transaction[] = [];
  let date = rec.nextDate;
  if (!rec.active) return { transactions, nextDate: date };
  while (date <= today && transactions.length < maxOccurrences) {
    transactions.push({ ...rec.template, date, recurringId: rec.id, createdAt: now });
    date = nextOccurrence(date, rec.frequency, rec.anchorDay);
  }
  return { transactions, nextDate: date };
}

export function frequencyLabel(f: Frequency): string {
  return f === 'weekly' ? 'Cada semana' : f === 'monthly' ? 'Cada mes' : 'Cada año';
}
