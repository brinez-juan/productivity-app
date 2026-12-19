import { useState } from 'react';
import type { Habit, HabitKind } from '../types';
import { saveHabit } from '../actions';
import { todayKey } from '../lib/dates';
import { Sheet } from './Sheet';

const COLORS = ['#22c55e', '#0ea5e9', '#a855f7', '#f59e0b', '#ef4444', '#ec4899', '#14b8a6', '#64748b'];
const ICONS = ['💧', '🏃', '📖', '🧘', '💪', '🥗', '🦷', '📵', '🚬', '🍺', '🍬', '☕', '🎮', '✍️', '🛏️', '💊'];

export function HabitForm({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const [form, setForm] = useState<Habit>(
    habit ?? {
      name: '',
      kind: 'good',
      unit: 'veces',
      target: 1,
      icon: '💧',
      color: COLORS[0],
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
          <input autoFocus value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Ej. Tomar agua" />
        </label>
        <div className="segmented" role="radiogroup" aria-label="Tipo">
          {(['good', 'bad'] as HabitKind[]).map((k) => (
            <button type="button" key={k} role="radio" aria-checked={form.kind === k} className={form.kind === k ? 'active' : ''} onClick={() => set('kind', k)}>
              {k === 'good' ? '👍 Bueno (meta)' : '👎 Malo (límite)'}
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
            <input value={form.unit} onChange={(e) => set('unit', e.target.value)} placeholder="vasos, minutos…" />
          </label>
        </div>
        {form.kind === 'bad' && <p className="hint">Baja el límite poco a poco cada semana (ej. 10 → 7 → 4). Estar debajo del límite cuenta como día logrado.</p>}
        <fieldset>
          <legend>Ícono</legend>
          <div className="chips">
            {ICONS.map((i) => (
              <button type="button" key={i} className={`chip emoji${form.icon === i ? ' active' : ''}`} onClick={() => set('icon', i)} aria-label={i}>
                {i}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Color</legend>
          <div className="chips">
            {COLORS.map((c) => (
              <button type="button" key={c} className={`swatch${form.color === c ? ' active' : ''}`} style={{ background: c }} onClick={() => set('color', c)} aria-label={`Color ${c}`} />
            ))}
          </div>
        </fieldset>
        <button className="btn primary" disabled={!valid}>
          Guardar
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
            {form.archived ? 'Desarchivar' : 'Archivar (se guarda su historial)'}
          </button>
        )}
      </form>
    </Sheet>
  );
}
