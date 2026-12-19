import { describe, expect, it } from 'vitest';
import type { Habit, HabitLog } from '../types';
import { bestStreak, cleanDays, currentStreak, dailyTotals, heatmap, isDayAchieved } from './habits';

const good: Habit = {
  id: 1, name: 'Agua', kind: 'good', unit: 'vasos', target: 3, icon: '💧', color: '#0ea5e9',
  archived: false, order: 0, createdOn: '2026-12-01',
};
const bad: Habit = { ...good, id: 2, name: 'Cigarros', kind: 'bad', unit: 'cigarros', target: 4 };

const log = (habitId: number, date: string, amount = 1): HabitLog => ({ habitId, date, amount, at: 0 });
const days = (habitId: number, dates: string[], amount: number) => dates.map((d) => log(habitId, d, amount));

describe('totales y logro del día', () => {
  it('suma los taps del día', () => {
    const totals = dailyTotals([log(1, '2026-12-10'), log(1, '2026-12-10'), log(1, '2026-12-11', 2), log(2, '2026-12-10')], 1);
    expect(totals.get('2026-12-10')).toBe(2);
    expect(totals.get('2026-12-11')).toBe(2);
  });

  it('bueno = llegar a la meta; malo = no pasar el límite', () => {
    expect(isDayAchieved(good, 3)).toBe(true);
    expect(isDayAchieved(good, 2)).toBe(false);
    expect(isDayAchieved(bad, 4)).toBe(true);
    expect(isDayAchieved(bad, 0)).toBe(true);
    expect(isDayAchieved(bad, 5)).toBe(false);
  });
});

describe('racha de hábitos buenos', () => {
  const logs = days(1, ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'], 3);

  it('cuenta días seguidos hasta hoy', () => {
    expect(currentStreak(good, [...logs, log(1, '2026-12-19', 3)], '2026-12-19')).toBe(5);
  });

  it('si hoy aún no cumples, la racha sigue viva hasta ayer', () => {
    expect(currentStreak(good, [...logs, log(1, '2026-12-19', 1)], '2026-12-19')).toBe(4);
  });

  it('un día sin cumplir rompe la racha', () => {
    const broken = days(1, ['2026-12-15', '2026-12-17', '2026-12-18'], 3);
    expect(currentStreak(good, broken, '2026-12-19')).toBe(2);
    expect(currentStreak(good, [], '2026-12-19')).toBe(0);
  });

  it('suma varios registros del mismo día', () => {
    const split = [log(1, '2026-12-18', 1), log(1, '2026-12-18', 2)];
    expect(currentStreak(good, split, '2026-12-19')).toBe(1);
  });

  it('mejor racha histórica', () => {
    const history = days(1, ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-10', '2026-12-11'], 3);
    expect(bestStreak(good, history, '2026-12-19')).toBe(4);
  });
});

describe('racha de hábitos malos', () => {
  it('cuenta los días dentro del límite desde que se creó, incluido hoy', () => {
    const habit = { ...bad, createdOn: '2026-12-15' };
    const logs = [log(2, '2026-12-16', 3), log(2, '2026-12-18', 4)];
    expect(currentStreak(habit, logs, '2026-12-19')).toBe(5);
  });

  it('pasarse del límite hoy deja la racha en 0', () => {
    const habit = { ...bad, createdOn: '2026-12-15' };
    expect(currentStreak(habit, [log(2, '2026-12-19', 5)], '2026-12-19')).toBe(0);
  });

  it('pasarse ayer reinicia la cuenta desde hoy', () => {
    const habit = { ...bad, createdOn: '2026-12-15' };
    expect(currentStreak(habit, [log(2, '2026-12-18', 9)], '2026-12-19')).toBe(1);
  });

  it('cuenta días limpios (cero)', () => {
    const habit = { ...bad, createdOn: '2026-12-15' };
    expect(cleanDays(habit, [log(2, '2026-12-16', 1)], '2026-12-19')).toBe(4);
  });
});

describe('heatmap', () => {
  it('marca intensidad, días futuros y días antes de crear el hábito', () => {
    const habit = { ...good, createdOn: '2026-12-17' };
    const cells = heatmap(habit, [log(1, '2026-12-17', 3), log(1, '2026-12-18', 1)], ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-20'], '2026-12-19');
    expect(cells[0].beforeStart).toBe(true);
    expect(cells[1]).toMatchObject({ level: 4, achieved: true });
    expect(cells[2]).toMatchObject({ level: 1, achieved: false });
    expect(cells[3].future).toBe(true);
  });
});
