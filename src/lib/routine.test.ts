import { describe, expect, it } from 'vitest';
import type { RoutineItem } from '../types';
import { periodForHour, routineProgress } from './routine';

const items: RoutineItem[] = [
  { id: 1, name: 'Agua', period: 'morning', order: 0, archived: false },
  { id: 2, name: 'Plan', period: 'morning', order: 1, archived: false },
  { id: 3, name: 'Viejo', period: 'morning', order: 2, archived: true },
  { id: 4, name: 'Leer', period: 'night', order: 0, archived: false },
];

describe('rutinas', () => {
  it('cuenta solo los pasos activos del día', () => {
    const checks = [
      { itemId: 1, date: '2026-12-19', at: 0 },
      { itemId: 3, date: '2026-12-19', at: 0 },
      { itemId: 2, date: '2026-12-18', at: 0 },
    ];
    expect(routineProgress(items, checks, 'morning', '2026-12-19')).toEqual({ done: 1, total: 2, complete: false });
    expect(routineProgress(items, [...checks, { itemId: 2, date: '2026-12-19', at: 0 }], 'morning', '2026-12-19').complete).toBe(true);
  });

  it('elige la rutina según la hora', () => {
    expect(periodForHour(7)).toBe('morning');
    expect(periodForHour(21)).toBe('night');
    expect(periodForHour(1)).toBe('night');
  });
});
