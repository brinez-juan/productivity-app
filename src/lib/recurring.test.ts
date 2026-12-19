import { describe, expect, it } from 'vitest';
import type { Recurring } from '../types';
import { generateDue, nextOccurrence } from './recurring';

const rent: Recurring = {
  id: 7,
  name: 'Renta',
  template: { kind: 'expense', amount: 8_000_00, accountId: 1, categoryId: 4, expenseType: 'fijo' },
  frequency: 'monthly',
  nextDate: '2026-10-01',
  anchorDay: 1,
  active: true,
};

describe('próxima fecha', () => {
  it('mensual respeta el día 31 después de febrero', () => {
    expect(nextOccurrence('2027-01-31', 'monthly', 31)).toBe('2027-02-28');
    expect(nextOccurrence('2027-02-28', 'monthly', 31)).toBe('2027-03-31');
    expect(nextOccurrence('2028-01-31', 'monthly', 31)).toBe('2028-02-29');
  });

  it('semanal y anual', () => {
    expect(nextOccurrence('2026-12-28', 'weekly', 28)).toBe('2027-01-04');
    expect(nextOccurrence('2028-02-29', 'yearly', 29)).toBe('2029-02-28');
  });
});

describe('generar recurrentes', () => {
  it('genera todos los meses vencidos y avanza la próxima fecha', () => {
    const { transactions, nextDate } = generateDue(rent, '2026-12-19', 123);
    expect(transactions.map((t) => t.date)).toEqual(['2026-10-01', '2026-11-01', '2026-12-01']);
    expect(transactions[0]).toMatchObject({ amount: 8_000_00, recurringId: 7, expenseType: 'fijo', createdAt: 123 });
    expect(nextDate).toBe('2027-01-01');
  });

  it('no genera nada si aún no vence', () => {
    const { transactions, nextDate } = generateDue({ ...rent, nextDate: '2027-01-01' }, '2026-12-19');
    expect(transactions).toHaveLength(0);
    expect(nextDate).toBe('2027-01-01');
  });

  it('genera el mismo día de vencimiento', () => {
    expect(generateDue({ ...rent, nextDate: '2026-12-19' }, '2026-12-19').transactions).toHaveLength(1);
  });

  it('un recurrente pausado no genera nada', () => {
    expect(generateDue({ ...rent, active: false }, '2026-12-19').transactions).toHaveLength(0);
  });

  it('tiene un tope de seguridad', () => {
    const weekly: Recurring = { ...rent, frequency: 'weekly', nextDate: '1990-01-01' };
    expect(generateDue(weekly, '2026-12-19', 0, 50).transactions).toHaveLength(50);
  });
});
