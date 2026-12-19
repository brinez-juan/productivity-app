import { describe, expect, it } from 'vitest';
import type { Account, Budget, Transaction } from '../types';
import {
  accountBalance,
  budgetStatuses,
  expensesByCategory,
  expensesByType,
  frequentCategoryIds,
  monthlyExpenses,
  monthlyIncome,
  netWorth,
} from './finance';

const debit: Account = { id: 1, name: 'Débito', kind: 'debit', initialBalance: 1_000_00, archived: false, order: 0 };
const credit: Account = { id: 2, name: 'TDC', kind: 'credit', initialBalance: 0, creditLimit: 20_000_00, archived: false, order: 1 };
const cash: Account = { id: 3, name: 'Efectivo', kind: 'cash', initialBalance: 200_00, archived: false, order: 2 };

let n = 0;
const tx = (p: Partial<Transaction>): Transaction => ({
  id: ++n, kind: 'expense', amount: 0, date: '2026-12-10', accountId: 1, createdAt: 0, ...p,
});

const txs: Transaction[] = [
  tx({ kind: 'income', amount: 5_000_00, accountId: 1, categoryId: 10 }),
  tx({ kind: 'expense', amount: 125_50, accountId: 1, categoryId: 1, expenseType: 'hormiga' }),
  tx({ kind: 'expense', amount: 1_500_00, accountId: 2, categoryId: 2, expenseType: 'importante' }),
  tx({ kind: 'transfer', amount: 1_000_00, accountId: 1, toAccountId: 2 }), // pago de tarjeta
  tx({ kind: 'transfer', amount: 300_00, accountId: 1, toAccountId: 3 }), // retiro de efectivo
  tx({ kind: 'expense', amount: 4_000_00, accountId: 1, categoryId: 3, expenseType: 'fijo', date: '2026-12-01' }),
  tx({ kind: 'expense', amount: 99_99, accountId: 3, categoryId: 1, date: '2026-11-30' }),
];

describe('saldos', () => {
  it('saldo = inicial + ingresos − gastos ± transferencias', () => {
    // 1000 + 5000 − 125.50 − 1000 − 300 − 4000 = 574.50
    expect(accountBalance(debit, txs)).toBe(574_50);
  });

  it('tarjeta de crédito: gastar genera deuda (negativo) y el pago la reduce', () => {
    expect(accountBalance(credit, txs)).toBe(-500_00);
  });

  it('efectivo recibe el retiro y resta su gasto', () => {
    expect(accountBalance(cash, txs)).toBe(200_00 + 300_00 - 99_99);
  });

  it('las transferencias no cambian el patrimonio', () => {
    const withoutTransfers = txs.filter((t) => t.kind !== 'transfer');
    expect(netWorth([debit, credit, cash], txs)).toBe(netWorth([debit, credit, cash], withoutTransfers));
    expect(netWorth([debit, credit, cash], txs)).toBe(574_50 - 500_00 + 400_01);
  });

  it('saldo a una fecha', () => {
    expect(accountBalance(cash, txs, '2026-11-30')).toBe(200_00 - 99_99);
  });

  it('no acumula error de punto flotante', () => {
    const many = Array.from({ length: 10 }, () => tx({ kind: 'income', amount: 10, accountId: 9 }));
    expect(accountBalance({ ...debit, id: 9, initialBalance: 0 }, many)).toBe(100);
  });
});

describe('gasto mensual', () => {
  it('suma gastos e ingresos del mes, sin transferencias', () => {
    expect(monthlyExpenses(txs, '2026-12')).toBe(125_50 + 1_500_00 + 4_000_00);
    expect(monthlyIncome(txs, '2026-12')).toBe(5_000_00);
    expect(monthlyExpenses(txs, '2026-11')).toBe(99_99);
  });

  it('agrupa por categoría y por tipo de gasto', () => {
    const byCat = expensesByCategory(txs, '2026-12');
    expect(byCat.get(1)).toBe(125_50);
    expect(byCat.get(3)).toBe(4_000_00);
    expect(expensesByType(txs, '2026-12')).toEqual({ hormiga: 125_50, importante: 1_500_00, fijo: 4_000_00, 'sin tipo': 0 });
  });

  it('ordena categorías por frecuencia', () => {
    expect(frequentCategoryIds(txs, 'expense')[0]).toBe(1);
  });
});

describe('presupuestos', () => {
  const budgets: Budget[] = [
    { id: 1, month: '2026-12', amount: 6_000_00 }, // total
    { id: 2, month: '2026-12', categoryId: 1, amount: 100_00 }, // comida
    { id: 3, month: '2026-11', amount: 1_000_00 },
  ];

  it('compara el total del mes y cada categoría', () => {
    const [total, food] = budgetStatuses(budgets, txs, '2026-12');
    expect(total).toMatchObject({ spent: 5_625_50, remaining: 374_50, over: false });
    expect(total.ratio).toBeCloseTo(0.9376, 3);
    expect(food).toMatchObject({ spent: 125_50, remaining: -25_50, over: true });
  });

  it('solo toma los presupuestos del mes pedido', () => {
    expect(budgetStatuses(budgets, txs, '2026-11')).toHaveLength(1);
    expect(budgetStatuses(budgets, txs, '2027-01')).toHaveLength(0);
  });
});
