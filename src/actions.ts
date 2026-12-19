import { db, type AppDB } from './db';
import { todayKey, toDateKey } from './lib/dates';
import { generateDue } from './lib/recurring';
import type { Habit, Recurring, RoutineItem, SleepLog, Transaction } from './types';

// Escrituras de la app. Las lecturas viven en los componentes con useLiveQuery.

export async function logHabit(habitId: number, amount = 1, at = Date.now(), database: AppDB = db) {
  return database.habitLogs.add({ habitId, amount, at, date: toDateKey(new Date(at)) });
}

export async function undoLastHabitLog(habitId: number, date: string, database: AppDB = db) {
  const logs = await database.habitLogs.where('[habitId+date]').equals([habitId, date]).sortBy('at');
  const last = logs.at(-1);
  if (last?.id !== undefined) await database.habitLogs.delete(last.id);
}

export async function saveHabit(habit: Habit, database: AppDB = db) {
  if (habit.id !== undefined) return database.habits.put(habit);
  const count = await database.habits.count();
  return database.habits.add({ ...habit, order: count, createdOn: habit.createdOn || todayKey() });
}

export async function startSleep(at = Date.now(), database: AppDB = db) {
  return database.sleepLogs.add({ bedAt: at });
}

export async function wakeUp(log: SleepLog, at = Date.now(), database: AppDB = db) {
  if (log.id === undefined) return;
  await database.sleepLogs.update(log.id, { wakeAt: at, date: toDateKey(new Date(at)) });
}

export async function saveSleep(log: SleepLog, database: AppDB = db) {
  const date = log.wakeAt ? toDateKey(new Date(log.wakeAt)) : undefined;
  return database.sleepLogs.put({ ...log, date });
}

export async function addTransaction(tx: Omit<Transaction, 'createdAt'>, database: AppDB = db) {
  await database.settings.put({ key: 'lastAccountId', value: tx.accountId });
  return database.transactions.put({ ...tx, createdAt: Date.now() } as Transaction);
}

/**
 * Genera las transacciones recurrentes vencidas. Corre al abrir la app.
 * Todo pasa en una transacción de IndexedDB y se salta fechas ya generadas,
 * así que abrir la app dos veces nunca duplica la renta.
 */
export async function runRecurring(today = todayKey(), database: AppDB = db): Promise<number> {
  return database.transaction('rw', database.recurring, database.transactions, async () => {
    const due = await database.recurring.where('nextDate').belowOrEqual(today).toArray();
    let created = 0;
    for (const rec of due) {
      const { transactions, nextDate } = generateDue(rec, today);
      for (const tx of transactions) {
        const exists = await database.transactions.where('[recurringId+date]').equals([rec.id!, tx.date]).count();
        if (exists === 0) {
          await database.transactions.add(tx);
          created++;
        }
      }
      await database.recurring.update(rec.id!, { nextDate });
    }
    return created;
  });
}

export async function saveRecurring(rec: Recurring, database: AppDB = db) {
  return database.recurring.put(rec);
}

export async function toggleRoutineCheck(item: RoutineItem, date: string, database: AppDB = db) {
  const existing = await database.routineChecks.where('[itemId+date]').equals([item.id!, date]).first();
  if (existing?.id !== undefined) await database.routineChecks.delete(existing.id);
  else await database.routineChecks.add({ itemId: item.id!, date, at: Date.now() });
}

export async function getSetting<T>(key: string, fallback: T, database: AppDB = db): Promise<T> {
  const row = await database.settings.get(key);
  return (row?.value as T) ?? fallback;
}

export async function setSetting(key: string, value: unknown, database: AppDB = db) {
  return database.settings.put({ key, value });
}

// ---------- Respaldo completo ----------

const TABLES = [
  'habits',
  'habitLogs',
  'sleepLogs',
  'accounts',
  'categories',
  'transactions',
  'recurring',
  'budgets',
  'routineItems',
  'routineChecks',
  'settings',
] as const;

export interface Backup {
  app: 'productivity-app';
  version: 1;
  exportedAt: string;
  data: Record<(typeof TABLES)[number], unknown[]>;
}

export async function exportBackup(database: AppDB = db): Promise<Backup> {
  const data = {} as Backup['data'];
  for (const name of TABLES) data[name] = await database.table(name).toArray();
  return { app: 'productivity-app', version: 1, exportedAt: new Date().toISOString(), data };
}

/** Reemplaza todos los datos con los de un respaldo. Valida el formato antes de borrar nada. */
export async function importBackup(backup: unknown, database: AppDB = db): Promise<void> {
  const b = backup as Partial<Backup>;
  if (!b || b.app !== 'productivity-app' || b.version !== 1 || typeof b.data !== 'object' || b.data === null) {
    throw new Error('El archivo no es un respaldo válido de esta app.');
  }
  for (const name of TABLES) {
    if (!Array.isArray(b.data[name])) throw new Error(`Al respaldo le falta la tabla "${name}".`);
  }
  await database.transaction('rw', TABLES.map((t) => database.table(t)), async () => {
    for (const name of TABLES) {
      await database.table(name).clear();
      await database.table(name).bulkAdd(b.data![name]);
    }
  });
}
