import { useState } from 'react';
import type { Habit, HabitLog } from '../types';
import { currentStreak, dailyTotals, isDayAchieved, progressLabel } from '../lib/habits';
import { logHabit, undoLastHabitLog } from '../actions';
import { useLongPress } from '../hooks';
import { ProgressBar } from './ProgressBar';
import { AmountSheet } from './AmountSheet';
import { HabitIcon } from './Icon';
import { Flame } from 'lucide-react';

/** Tap = +1. Mantener presionado = cantidad exacta. */
export function HabitCard({ habit, logs, today }: { habit: Habit; logs: HabitLog[]; today: string }) {
  const [askAmount, setAskAmount] = useState(false);
  const [flash, setFlash] = useState(false);
  const total = dailyTotals(logs, habit.id).get(today) ?? 0;
  const streak = currentStreak(habit, logs, today);
  const achieved = isDayAchieved(habit, total);
  const over = habit.kind === 'bad' && !achieved;

  const plusOne = () => {
    void logHabit(habit.id!, 1);
    setFlash(true);
    window.setTimeout(() => setFlash(false), 250);
  };
  const press = useLongPress(plusOne, () => setAskAmount(true));
  const ratio = habit.target > 0 ? total / habit.target : 0;

  return (
    <>
      <div
        className={`habit-card${flash ? ' flash' : ''}${achieved && habit.kind === 'good' ? ' done' : ''}${over ? ' over' : ''}`}
        role="button"
        tabIndex={0}
        aria-label={`${habit.name}: ${progressLabel(habit, total)}. Sumar 1`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            plusOne();
          }
        }}
        {...press}
      >
        <div className="habit-icon" aria-hidden="true">
          <HabitIcon name={habit.icon} />
        </div>
        <div className="habit-body">
          <div className="habit-title">
            <strong>{habit.name}</strong>
            {streak > 0 && (
              <span className="streak" aria-label={`Racha de ${streak} días`}>
                <Flame size={14} strokeWidth={1.75} aria-hidden="true" />
                {streak}
              </span>
            )}
          </div>
          <small className="muted">{progressLabel(habit, total)}</small>
          <ProgressBar ratio={ratio} tone={habit.kind === 'bad' ? (over ? 'bad' : ratio >= 0.75 ? 'warn' : 'ok') : 'ok'} />
        </div>
        <div className="habit-count" aria-hidden="true">
          {total}
        </div>
      </div>
      {askAmount && (
        <AmountSheet
          habit={habit}
          onClose={() => setAskAmount(false)}
          onUndo={total > 0 ? () => void undoLastHabitLog(habit.id!, today) : undefined}
        />
      )}
    </>
  );
}
