import { useState } from 'react';
import type { Habit, HabitKind } from '../types';
import { saveHabit } from '../actions';
import { todayKey } from '../lib/dates';
import { HABIT_ICON_NAMES, habitIconName } from '../lib/habitIcons';
import { Sheet } from './Sheet';
import { HabitIcon } from './Icon';

export function HabitForm({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const [form, setForm] = useState<Habit>(
    habit ? { ...habit, icon: habitIconName(habit.icon) } : {
      name: '',
      kind: 'good',
      unit: 'veces',
      target: 1,
      icon: 'droplet',
      color: '',
      archived: false,
      order: 0,
      createdOn: todayKey(),
    },
  );
  const set = <K extends keyof Habit>(k: K, v: Habit[K]) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.name.trim() !== '' && form.target >= 0 && form.unit.trim() !== '';

  return (
    <Sheet title={habit ? 'Editar hábito' : 'Nuevo hábito'} onClose={onClose}>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid) return;
          await saveHabit({ ...form, name: form.name.trim(), unit: form.unit.trim() });
          onClose();
        }}
      >
        <label>
          Nombre
          <input autoFocus value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Tomar agua" />
        </label>
        <div className="segmented" role="radiogroup" aria-label="Tipo">
          {(['good', 'bad'] as HabitKind[]).map((k) => (
            <button type="button" key={k} role="radio" aria-checked={form.kind === k} className={form.kind === k ? 'active' : ''} onClick={() => set('kind', k)}>
              {k === 'good' ? 'Hacer más' : 'Hacer menos'}
            </button>
          ))}
        </div>
        <div className="row">
          <label>
            {form.kind === 'good' ? 'Meta diaria' : 'Límite diario'}
            <input inputMode="decimal" type="number" min={0} step="any" value={form.target} onChange={(e) => set('target', Number(e.target.value))} />
          </label>
          <label>
            Unidad
            <input value={form.unit} onChange={(e) => set('unit', e.target.value)} placeholder="vasos" />
          </label>
        </div>
        <fieldset>
          <legend>Ícono</legend>
          <div className="icon-grid">
            {HABIT_ICON_NAMES.map((name) => (
              <button type="button" key={name} className={`icon-choice${form.icon === name ? ' active' : ''}`} onClick={() => set('icon', name)} aria-label={name} aria-pressed={form.icon === name}>
                <HabitIcon name={name} size={20} />
              </button>
            ))}
          </div>
        </fieldset>
        <button className="btn primary" disabled={!valid}>
          Guardar hábito
        </button>
        {habit && (
          <button
            type="button"
            className="btn ghost"
            onClick={async () => {
              await saveHabit({ ...form, archived: !form.archived });
              onClose();
            }}
          >
            {form.archived ? 'Desarchivar' : 'Archivar'}
          </button>
        )}
      </form>
    </Sheet>
  );
}
