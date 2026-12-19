import { describe, expect, it } from 'vitest';
import type { SleepLog } from '../types';
import {
  averageHours,
  bedtimeMinutesFromNoon,
  consistency,
  isComplete,
  nightDate,
  nightsBetween,
  openSleep,
  sleepHours,
  sleepMinutes,
  weeklySleepDebt,
} from './sleep';

const t = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const night = (bedDay: number, bedH: number, wakeDay: number, wakeH: number, bedMin = 0, wakeMin = 0): SleepLog => ({
  bedAt: t(2026, 12, bedDay, bedH, bedMin),
  wakeAt: t(2026, 12, wakeDay, wakeH, wakeMin),
});

describe('horas de sueño', () => {
  it('calcula horas cruzando la medianoche', () => {
    const n = night(18, 23, 19, 7, 30) as Required<SleepLog>;
    expect(sleepMinutes(n)).toBe(450);
    expect(sleepHours(n)).toBe(7.5);
  });

  it('la noche pertenece al día en que despiertas', () => {
    expect(nightDate(night(18, 23, 19, 7) as Required<SleepLog>)).toBe('2026-12-19');
    // Acostarse después de medianoche también cae en el día de despertar
    expect(nightDate(night(19, 1, 19, 8) as Required<SleepLog>)).toBe('2026-12-19');
  });

  it('datos al revés no dan horas negativas', () => {
    expect(sleepMinutes({ bedAt: t(2026, 12, 19, 8), wakeAt: t(2026, 12, 19, 7) })).toBe(0);
  });

  it('promedia solo noches completas del rango', () => {
    const logs = [night(15, 23, 16, 7), night(16, 23, 17, 7), night(17, 23, 18, 6), { bedAt: t(2026, 12, 18, 23) }];
    const nights = nightsBetween(logs, '2026-12-17', '2026-12-19');
    expect(nights).toHaveLength(2);
    expect(averageHours(nights)).toBe(7.5);
    expect(averageHours([])).toBeNull();
  });
});

describe('consistencia y deuda', () => {
  it('11:30 pm y 12:30 am quedan a una hora de distancia', () => {
    expect(bedtimeMinutesFromNoon(t(2026, 12, 18, 23, 30))).toBe(690);
    expect(bedtimeMinutesFromNoon(t(2026, 12, 19, 0, 30))).toBe(750);
  });

  it('horario idéntico = consistencia perfecta', () => {
    const nights = [night(16, 23, 17, 7), night(17, 23, 18, 7)].filter(isComplete);
    expect(consistency(nights)).toEqual({ bedtimeSdMin: 0, wakeSdMin: 0 });
    expect(consistency(nights.slice(0, 1))).toBeNull();
  });

  it('variación alrededor de medianoche no explota', () => {
    const nights = [night(16, 23, 17, 7, 30), night(18, 0, 18, 8, 30)].filter(isComplete);
    expect(consistency(nights)!.bedtimeSdMin).toBe(30);
  });

  it('deuda semanal: suma lo que faltó para la meta en los últimos 7 días', () => {
    const logs = [
      night(11, 23, 12, 7), // 12 dic: fuera de la ventana 13–19
      night(12, 1, 12, 5), // 12 dic: fuera
      night(14, 1, 14, 7), // 6 h → falta 2
      night(15, 23, 16, 6), // 7 h → falta 1
      night(18, 23, 19, 9), // 10 h → repaga 2
    ];
    expect(weeklySleepDebt(logs, '2026-12-19', 8)).toBe(1);
    expect(weeklySleepDebt([night(18, 23, 19, 10)], '2026-12-19', 8)).toBe(0);
  });

  it('encuentra la noche abierta', () => {
    const open = { bedAt: t(2026, 12, 18, 23) };
    expect(openSleep([night(16, 23, 17, 7), open])).toBe(open);
    expect(openSleep([night(16, 23, 17, 7)])).toBeUndefined();
  });
});
