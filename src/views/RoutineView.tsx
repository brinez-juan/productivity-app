import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import type { RoutineItem, RoutinePeriod } from '../types';
import { addDays, lastNDays, formatDay } from '../lib/dates';
import { periodForHour, routineProgress } from '../lib/routine';
import { toggleRoutineCheck } from '../actions';
import { ProgressBar } from '../components/ProgressBar';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';

const TITLES: Record<RoutinePeriod, string> = { morning: 'Mañana', night: 'Noche' };

export function RoutineView({ today }: { today: string }) {
  const items = useLiveQuery(() => db.routineItems.orderBy('order').toArray(), []);
  const checks = useLiveQuery(() => db.routineChecks.where('date').aboveOrEqual(addDays(today, -6)).toArray(), [today]);
  const [period, setPeriod] = useState<RoutinePeriod>(() => periodForHour(new Date().getHours()));
  const [editMode, setEditMode] = useState(false);
  const [newName, setNewName] = useState('');

  const list = (items ?? []).filter((i) => i.period === period && !i.archived);
  const doneToday = new Set((checks ?? []).filter((c) => c.date === today).map((c) => c.itemId));
  const progress = routineProgress(items ?? [], checks ?? [], period, today);
  const week = lastNDays(7, today).map((d) => ({ d, ...routineProgress(items ?? [], checks ?? [], period, d) }));

  const move = async (item: RoutineItem, dir: -1 | 1) => {
    const idx = list.findIndex((i) => i.id === item.id);
    const other = list[idx + dir];
    if (!other) return;
    await db.transaction('rw', db.routineItems, async () => {
      await db.routineItems.update(item.id!, { order: other.order });
      await db.routineItems.update(other.id!, { order: item.order });
    });
  };

  return (
    <div className="view">
      <header className="view-header row-between">
        <h1>Rutina</h1>
        <button className="btn small" onClick={() => setEditMode((e) => !e)}>
          {editMode ? 'Terminar edición' : 'Editar pasos'}
        </button>
      </header>

      <div className="segmented">
        {(['morning', 'night'] as RoutinePeriod[]).map((p) => (
          <button key={p} className={period === p ? 'active' : ''} onClick={() => setPeriod(p)}>
            {TITLES[p]}
          </button>
        ))}
      </div>

      <section className="card">
        <div className="row-between">
          <strong>{progress.complete ? 'Rutina completa' : `${progress.done} de ${progress.total}`}</strong>
        </div>
        <ProgressBar ratio={progress.total ? progress.done / progress.total : 0} />
      </section>

      <ul className="checklist">
        {list.map((item, idx) => (
          <li key={item.id}>
            {editMode ? (
              <div className="edit-row">
                <input defaultValue={item.name} onBlur={(e) => e.target.value.trim() && void db.routineItems.update(item.id!, { name: e.target.value.trim() })} aria-label="Nombre del paso" />
                <button className="icon-btn" disabled={idx === 0} onClick={() => void move(item, -1)} aria-label="Subir paso">
                  <ArrowUp size={18} strokeWidth={1.75} />
                </button>
                <button className="icon-btn" disabled={idx === list.length - 1} onClick={() => void move(item, 1)} aria-label="Bajar paso">
                  <ArrowDown size={18} strokeWidth={1.75} />
                </button>
                <button className="icon-btn" onClick={() => void db.routineItems.update(item.id!, { archived: true })} aria-label="Quitar paso">
                  <Trash2 size={18} strokeWidth={1.75} />
                </button>
              </div>
            ) : (
              <label className={`check-item${doneToday.has(item.id!) ? ' checked' : ''}`}>
                <input type="checkbox" checked={doneToday.has(item.id!)} onChange={() => void toggleRoutineCheck(item, today)} />
                <span>{item.name}</span>
              </label>
            )}
          </li>
        ))}
      </ul>

      {editMode && (
        <form
          className="row"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newName.trim()) return;
            const maxOrder = Math.max(-1, ...(items ?? []).filter((i) => i.period === period).map((i) => i.order));
            await db.routineItems.add({ name: newName.trim(), period, order: maxOrder + 1, archived: false });
            setNewName('');
          }}
        >
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nuevo paso…" aria-label="Nuevo paso" />
          <button className="btn primary">Agregar paso</button>
        </form>
      )}

      <section className="card">
        <h2>Últimos 7 días</h2>
        <div className="week-dots">
          {week.map((w) => (
            <div key={w.d} className="week-dot">
              <span className={w.complete ? 'dot full' : w.done > 0 ? 'dot half' : 'dot'} />
              <small>{formatDay(w.d, { weekday: 'narrow' })}</small>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
