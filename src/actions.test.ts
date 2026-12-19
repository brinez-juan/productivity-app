import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { AppDB } from './db';
import { exportBackup, importBackup, logHabit, runRecurring, undoLastHabitLog } from './actions';

let i = 0;
const dbs: AppDB[] = [];
const fresh = () => {
  const d = new AppDB(`test-${++i}`);
  dbs.push(d);
  return d;
};
afterEach(async () => {
  for (const d of dbs.splice(0)) await d.delete();
});

describe('base de datos', () => {
  it('siembra categorías, cuentas y rutina al crearse', async () => {
    const db = fresh();
    expect(await db.categories.count()).toBeGreaterThan(5);
    expect(await db.accounts.count()).toBe(2);
    expect(await db.routineItems.where('period').equals('night').count()).toBe(3);
  });

  it('cada tap es un registro; deshacer quita el último', async () => {
    const db = fresh();
    const at = new Date(2026, 11, 18, 23, 30).getTime();
    await logHabit(1, 1, at, db);
    await logHabit(1, 1, at + 1000, db);
    expect(await db.habitLogs.where('date').equals('2026-12-18').count()).toBe(2);
    await undoLastHabitLog(1, '2026-12-18', db);
    expect(await db.habitLogs.count()).toBe(1);
  });

  it('los recurrentes no se duplican aunque abras la app dos veces', async () => {
    const db = fresh();
    await db.recurring.add({
      name: 'Spotify',
      template: { kind: 'expense', amount: 129_00, accountId: 1, expenseType: 'fijo' },
      frequency: 'monthly',
      nextDate: '2026-11-05',
      anchorDay: 5,
      active: true,
    });
    expect(await runRecurring('2026-12-19', db)).toBe(2);
    expect(await runRecurring('2026-12-19', db)).toBe(0);
    expect((await db.transactions.toArray()).map((t) => t.date).sort()).toEqual(['2026-11-05', '2026-12-05']);
    expect((await db.recurring.toArray())[0].nextDate).toBe('2027-01-05');
  });

  it('respaldo: exporta y restaura todo', async () => {
    const a = fresh();
    await logHabit(1, 3, Date.now(), a);
    const backup = JSON.parse(JSON.stringify(await exportBackup(a)));
    const b = fresh();
    await importBackup(backup, b);
    expect(await b.habitLogs.count()).toBe(1);
    expect(await b.categories.count()).toBe(await a.categories.count());
    await expect(importBackup({ app: 'otra' }, b)).rejects.toThrow('respaldo válido');
    expect(await b.habitLogs.count()).toBe(1);
  });
});

describe('migración a v2 (sin emojis)', () => {
  it('convierte los íconos emoji de hábitos y quita los de categorías', async () => {
    const name = `test-migracion-${++i}`;
    const { default: Dexie } = await import('dexie');
    const old = new Dexie(name);
    old.version(1).stores({ habits: '++id, archived, order', categories: '++id, kind, archived' });
    await old.table('habits').bulkAdd([
      { name: 'Agua', icon: '💧', kind: 'good', unit: 'vasos', target: 8, color: '#000', archived: false, order: 0, createdOn: '2026-12-01' },
      { name: 'Raro', icon: '🦄', kind: 'good', unit: 'veces', target: 1, color: '#000', archived: false, order: 1, createdOn: '2026-12-01' },
    ]);
    await old.table('categories').add({ name: 'Comida', icon: '🍔', kind: 'expense', archived: false });
    old.close();

    const db = new AppDB(name);
    dbs.push(db);
    expect((await db.habits.orderBy('order').toArray()).map((h) => h.icon)).toEqual(['droplet', 'circle']);
    expect((await db.categories.toArray())[0].icon).toBe('');
  });
});
