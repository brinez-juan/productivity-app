import type { Account, Budget, ExpenseType, Transaction } from '../types';
import type { Cents } from './money';
import { monthKey, type MonthKey } from './dates';

/**
 * Efecto de una transacción sobre una cuenta (centavos, con signo).
 * Gasto resta, ingreso suma; una transferencia resta del origen y suma al destino.
 */
export function effectOn(accountId: number, tx: Transaction): Cents {
  switch (tx.kind) {
    case 'expense':
      return tx.accountId === accountId ? -tx.amount : 0;
    case 'income':
      return tx.accountId === accountId ? tx.amount : 0;
    case 'transfer': {
      let delta = 0;
      if (tx.accountId === accountId) delta -= tx.amount;
      if (tx.toAccountId === accountId) delta += tx.amount;
      return delta;
    }
  }
}

/**
 * Saldo actual = saldo inicial + movimientos. En una tarjeta de crédito un saldo
 * negativo es lo que debes; pagarla con una transferencia lo regresa hacia 0.
 */
export function accountBalance(account: Account, txs: Transaction[], upTo?: string): Cents {
  if (account.id === undefined) return account.initialBalance;
  return txs.reduce(
    (sum, tx) => (upTo && tx.date > upTo ? sum : sum + effectOn(account.id!, tx)),
    account.initialBalance,
  );
}

export function balances(accounts: Account[], txs: Transaction[]): Map<number, Cents> {
  const map = new Map<number, Cents>();
  for (const a of accounts) if (a.id !== undefined) map.set(a.id, accountBalance(a, txs));
  return map;
}

/** Patrimonio neto: suma de saldos (las deudas de crédito restan). */
export function netWorth(accounts: Account[], txs: Transaction[]): Cents {
  return accounts.reduce((sum, a) => sum + accountBalance(a, txs), 0);
}

export function txsInMonth(txs: Transaction[], month: MonthKey): Transaction[] {
  return txs.filter((t) => monthKey(t.date) === month);
}

/** Total gastado en el mes (las transferencias no son gasto). */
export function monthlyExpenses(txs: Transaction[], month: MonthKey): Cents {
  return txsInMonth(txs, month)
    .filter((t) => t.kind === 'expense')
    .reduce((s, t) => s + t.amount, 0);
}

export function monthlyIncome(txs: Transaction[], month: MonthKey): Cents {
  return txsInMonth(txs, month)
    .filter((t) => t.kind === 'income')
    .reduce((s, t) => s + t.amount, 0);
}

export function expensesByCategory(txs: Transaction[], month: MonthKey): Map<number | 'none', Cents> {
  const map = new Map<number | 'none', Cents>();
  for (const t of txsInMonth(txs, month)) {
    if (t.kind !== 'expense') continue;
    const key = t.categoryId ?? 'none';
    map.set(key, (map.get(key) ?? 0) + t.amount);
  }
  return map;
}

export function expensesByType(txs: Transaction[], month: MonthKey): Record<ExpenseType | 'sin tipo', Cents> {
  const out: Record<ExpenseType | 'sin tipo', Cents> = { hormiga: 0, importante: 0, fijo: 0, 'sin tipo': 0 };
  for (const t of txsInMonth(txs, month)) {
    if (t.kind !== 'expense') continue;
    out[t.expenseType ?? 'sin tipo'] += t.amount;
  }
  return out;
}

export interface BudgetStatus {
  budget: Budget;
  spent: Cents;
  remaining: Cents;
  /** 0–1+ (puede pasar de 1 si te excediste). */
  ratio: number;
  over: boolean;
}

/** Compara cada presupuesto del mes contra la suma de gastos (total o por categoría). */
export function budgetStatuses(budgets: Budget[], txs: Transaction[], month: MonthKey): BudgetStatus[] {
  const monthTxs = txsInMonth(txs, month).filter((t) => t.kind === 'expense');
  return budgets
    .filter((b) => b.month === month)
    .map((budget) => {
      const spent = monthTxs
        .filter((t) => budget.categoryId === undefined || t.categoryId === budget.categoryId)
        .reduce((s, t) => s + t.amount, 0);
      const remaining = budget.amount - spent;
      return {
        budget,
        spent,
        remaining,
        ratio: budget.amount > 0 ? spent / budget.amount : spent > 0 ? Infinity : 0,
        over: spent > budget.amount,
      };
    });
}

/** Categorías ordenadas por uso (las más frecuentes primero) para preseleccionarlas. */
export function frequentCategoryIds(txs: Transaction[], kind: 'expense' | 'income', limit = 6): number[] {
  const counts = new Map<number, number>();
  for (const t of txs) {
    if (t.kind !== kind || t.categoryId === undefined) continue;
    counts.set(t.categoryId, (counts.get(t.categoryId) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
}
