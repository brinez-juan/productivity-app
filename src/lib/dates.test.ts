import { describe, expect, it } from 'vitest';
import { addDays, addMonths, dateRange, daysBetween, lastNDays, monthKey, toDateKey } from './dates';

describe('fechas locales', () => {
  it('11:30 pm cuenta para ese día, no para el siguiente', () => {
    expect(toDateKey(new Date(2026, 11, 18, 23, 30))).toBe('2026-12-18');
    expect(toDateKey(new Date(2026, 11, 19, 0, 5))).toBe('2026-12-19');
  });

  it('suma días cruzando meses y años', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });

  it('cuenta días entre fechas', () => {
    expect(daysBetween('2026-12-01', '2026-12-19')).toBe(18);
    expect(daysBetween('2026-12-19', '2026-12-01')).toBe(-18);
  });

  it('genera rangos y meses', () => {
    expect(dateRange('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(lastNDays(3, '2026-12-19')).toEqual(['2026-12-17', '2026-12-18', '2026-12-19']);
    expect(monthKey('2026-12-19')).toBe('2026-12');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
  });
});
