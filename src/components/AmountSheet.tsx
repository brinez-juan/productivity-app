import { useState } from 'react';
import type { Habit } from '../types';
import { logHabit } from '../actions';
import { Sheet } from './Sheet';

export function AmountSheet({ habit, onClose, onUndo }: { habit: Habit; onClose: () => void; onUndo?: () => void }) {
  const [value, setValue] = useState('');
  const amount = Number(value.replace(',', '.'));
  const valid = value !== '' && Number.isFinite(amount) && amount > 0;

  return (
    <Sheet title={`${habit.icon} ${habit.name}`} onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          void logHabit(habit.id!, amount);
          onClose();
        }}
      >
        <label>
          Cantidad ({habit.unit})
          <input autoFocus inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Ej. 3" />
        </label>
        <div className="chips">
          {[2, 3, 5, 10].map((n) => (
            <button
              type="button"
              key={n}
              className="chip"
              onClick={() => {
                void logHabit(habit.id!, n);
                onClose();
              }}
            >
              +{n}
            </button>
          ))}
        </div>
        <button className="btn primary" disabled={!valid}>
          Registrar
        </button>
        {onUndo && (
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              onUndo();
              onClose();
            }}
          >
            Deshacer el último registro de hoy
          </button>
        )}
      </form>
    </Sheet>
  );
}
