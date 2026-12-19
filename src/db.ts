import Dexie, { type EntityTable } from 'dexie';
import { habitIconName } from './lib/habitIcons';
import type {
  Account,
  Budget,
  Category,
  Habit,
  HabitLog,
  Recurring,
  RoutineCheck,
  RoutineItem,
  Setting,
  SleepLog,
  Transaction,
} from './types';

export class AppDB extends Dexie {
  habits!: EntityTable<Habit, 'id'>;
  habitLogs!: EntityTable<HabitLog, 'id'>;
  sleepLogs!: EntityTable<SleepLog, 'id'>;
  accounts!: EntityTable<Account, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  transactions!: EntityTable<Transaction, 'id'>;
  recurring!: EntityTable<Recurring, 'id'>;
  budgets!: EntityTable<Budget, 'id'>;
  routineItems!: EntityTable<RoutineItem, 'id'>;
  routineChecks!: EntityTable<RoutineCheck, 'id'>;
  settings!: EntityTable<Setting, 'key'>;

  constructor(name = 'productivity-app') {
    super(name);
    // Solo se indexan los campos por los que se busca. Nuevas versiones del esquema
    // se agregan con this.version(2)… sin tocar esta.
    this.version(1).stores({
      habits: '++id, archived, order',
      habitLogs: '++id, habitId, date, [habitId+date]',
      sleepLogs: '++id, bedAt, wakeAt, date',
      accounts: '++id, archived, order',
      categories: '++id, kind, archived',
      transactions: '++id, date, accountId, toAccountId, categoryId, recurringId, [recurringId+date]',
      recurring: '++id, nextDate, active',
      budgets: '++id, month, [month+categoryId]',
      routineItems: '++id, period, order',
      routineChecks: '++id, date, [itemId+date]',
      settings: 'key',
    });

    // v2: la interfaz deja los emojis. Los hábitos pasan a íconos de línea por nombre
    // y las categorías se muestran solo con su nombre.
    this.version(2).stores({}).upgrade(async (tx) => {
      await tx
        .table('habits')
        .toCollection()
        .modify((h: Habit) => {
          h.icon = habitIconName(h.icon);
        });
      await tx
        .table('categories')
        .toCollection()
        .modify((c: Category) => {
          c.icon = '';
        });
    });

    this.on('populate', (tx) => {
      const categories: Category[] = [
        { name: 'Comida', icon: '', kind: 'expense', archived: false },
        { name: 'Súper', icon: '', kind: 'expense', archived: false },
        { name: 'Transporte', icon: '', kind: 'expense', archived: false },
        { name: 'Salidas', icon: '', kind: 'expense', archived: false },
        { name: 'Escuela', icon: '', kind: 'expense', archived: false },
        { name: 'Suscripciones', icon: '', kind: 'expense', archived: false },
        { name: 'Casa', icon: '', kind: 'expense', archived: false },
        { name: 'Salud', icon: '', kind: 'expense', archived: false },
        { name: 'Otros', icon: '', kind: 'expense', archived: false },
        { name: 'Sueldo', icon: '', kind: 'income', archived: false },
        { name: 'Proyectos', icon: '', kind: 'income', archived: false },
        { name: 'Regalos', icon: '', kind: 'income', archived: false },
        { name: 'Otros ingresos', icon: '', kind: 'income', archived: false },
      ];
      tx.table('categories').bulkAdd(categories);
      tx.table('accounts').bulkAdd([
        { name: 'Efectivo', kind: 'cash', initialBalance: 0, archived: false, order: 0 },
        { name: 'Débito', kind: 'debit', initialBalance: 0, archived: false, order: 1 },
      ] satisfies Account[]);
      tx.table('routineItems').bulkAdd([
        { name: 'Tomar un vaso de agua', period: 'morning', order: 0, archived: false },
        { name: 'Revisar el plan del día', period: 'morning', order: 1, archived: false },
        { name: 'Registrar cómo dormí', period: 'morning', order: 2, archived: false },
        { name: 'Registrar los gastos del día', period: 'night', order: 0, archived: false },
        { name: 'Preparar lo de mañana', period: 'night', order: 1, archived: false },
        { name: 'Sin pantallas 30 min antes de dormir', period: 'night', order: 2, archived: false },
      ] satisfies RoutineItem[]);
    });
  }
}

export const db = new AppDB();
