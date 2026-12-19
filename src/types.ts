import type { Cents } from './lib/money';
import type { DateKey } from './lib/dates';

// Regla del modelo: se guardan eventos y todo lo demás (rachas, saldos, totales) se calcula.
// Nada se borra si tiene historial: se archiva.

export type HabitKind = 'good' | 'bad';

export interface Habit {
  id?: number;
  name: string;
  kind: HabitKind;
  /** Unidad libre: veces, minutos, vasos, cigarros, pesos… */
  unit: string;
  /** Meta diaria (hábito bueno) o límite diario (hábito malo). */
  target: number;
  icon: string;
  color: string;
  archived: boolean;
  order: number;
  /** Día en que se creó: las rachas no cuentan días anteriores. */
  createdOn: DateKey;
}

export interface HabitLog {
  id?: number;
  habitId: number;
  /** Momento exacto del registro (ms). */
  at: number;
  /** Día local del registro. */
  date: DateKey;
  amount: number;
}

export interface SleepLog {
  id?: number;
  bedAt: number;
  /** Vacío mientras sigues dormido. */
  wakeAt?: number;
  /** Día al que pertenece la noche: el día en que despiertas. */
  date?: DateKey;
  quality?: 1 | 2 | 3 | 4 | 5;
  note?: string;
}

export type AccountKind = 'debit' | 'credit' | 'cash' | 'investment';

export interface Account {
  id?: number;
  name: string;
  kind: AccountKind;
  initialBalance: Cents;
  creditLimit?: Cents;
  /** Día de corte de la tarjeta (1–31). */
  cutoffDay?: number;
  archived: boolean;
  order: number;
}

export type CategoryKind = 'income' | 'expense';

export interface Category {
  id?: number;
  name: string;
  icon: string;
  kind: CategoryKind;
  archived: boolean;
}

export type TransactionKind = 'expense' | 'income' | 'transfer';
export type ExpenseType = 'hormiga' | 'importante' | 'fijo';

export interface Transaction {
  id?: number;
  kind: TransactionKind;
  /** Siempre positivo, en centavos. El signo lo da `kind`. */
  amount: Cents;
  date: DateKey;
  accountId: number;
  /** Solo en transferencias: cuenta que recibe (ej. pagar la tarjeta desde débito). */
  toAccountId?: number;
  categoryId?: number;
  expenseType?: ExpenseType;
  note?: string;
  /** Si la generó un recurrente, su id. */
  recurringId?: number;
  createdAt: number;
}

export type Frequency = 'weekly' | 'monthly' | 'yearly';

export type TransactionTemplate = Omit<Transaction, 'id' | 'date' | 'recurringId' | 'createdAt'>;

export interface Recurring {
  id?: number;
  name: string;
  template: TransactionTemplate;
  frequency: Frequency;
  /** Próxima fecha pendiente de generar. */
  nextDate: DateKey;
  /** Día del mes original (para que el 31 vuelva a ser 31 después de febrero). */
  anchorDay: number;
  active: boolean;
}

export interface Budget {
  id?: number;
  /** 'YYYY-MM' */
  month: string;
  /** Sin categoría = presupuesto total del mes. */
  categoryId?: number;
  amount: Cents;
}

export type RoutinePeriod = 'morning' | 'night';

export interface RoutineItem {
  id?: number;
  name: string;
  period: RoutinePeriod;
  order: number;
  archived: boolean;
}

export interface RoutineCheck {
  id?: number;
  itemId: number;
  date: DateKey;
  at: number;
}

export interface Setting {
  key: string;
  value: unknown;
}
