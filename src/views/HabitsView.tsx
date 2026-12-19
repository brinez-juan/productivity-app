import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from 'recharts';
import { db } from '../db';
import type { Habit, HabitLog } from '../types';
import { addDays, dateRange, formatDay, formatTime, fromDateKey, lastNDays } from '../lib/dates';
import { bestStreak, cleanDays, currentStreak, dailyTotals, formatAmount, heatmap } from '../lib/habits';
import { HabitCard } from '../components/HabitCard';
import { HabitForm } from '../components/HabitForm';
import { Heatmap } from '../components/Heatmap';
import { Sheet } from '../components/Sheet';

export function HabitsView({ today }: { today: string }) {
  const habits = useLiveQuery(() => db.habits.orderBy('order').toArray(), []);
  const logs = useLiveQuery(() => db.habitLogs.toArray(), []);
  const [editing, setEditing] = useState<Habit | 'new' | null>(null);
  const [detail, setDetail] = useState<Habit | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const active = habits?.filter((h) => !h.archived) ?? [];
  const archived = habits?.filter((h) => h.archived) ?? [];

  return (
    <div className="view">
      <header className="view-header row-between">
        <h1>Hábitos</h1>
        <button className="btn small primary" onClick={() => setEditing('new')}>
          + Nuevo
        </button>
      </header>

      {active.length === 0 && (
        <div className="card empty">
          <p>Crea hábitos buenos con meta (ej. 8 vasos de agua) o malos con límite (ej. máximo 4 cigarros).</p>
        </div>
      )}

      {active.map((h) => (
        <div key={h.id} className="habit-row">
          <HabitCard habit={h} logs={logs ?? []} today={today} />
          <button className="icon-btn" onClick={() => setDetail(h)} aria-label={`Estadísticas de ${h.name}`}>
            📊
          </button>
        </div>
      ))}

      {archived.length > 0 && (
        <button className="link" onClick={() => setShowArchived((s) => !s)}>
          {showArchived ? 'Ocultar archivados' : `Ver archivados (${archived.length})`}
        </button>
      )}
      {showArchived &&
        archived.map((h) => (
          <button key={h.id} className="card list-item" onClick={() => setDetail(h)}>
            {h.icon} {h.name} <small className="muted">archivado</small>
          </button>
        ))}

      {editing && <HabitForm habit={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {detail && (
        <HabitDetail
          habit={detail}
          logs={(logs ?? []).filter((l) => l.habitId === detail.id)}
          today={today}
          onEdit={() => {
            setEditing(detail);
            setDetail(null);
          }}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  );
}

function HabitDetail({ habit, logs, today, onEdit, onClose }: { habit: Habit; logs: HabitLog[]; today: string; onEdit: () => void; onClose: () => void }) {
  // Heatmap de 18 semanas que empieza en lunes.
  const end = today;
  const startRaw = addDays(end, -7 * 18 + 1);
  const dow = (fromDateKey(startRaw).getDay() + 6) % 7; // 0 = lunes
  const days = dateRange(addDays(startRaw, -dow), end);
  const totals = dailyTotals(logs, habit.id);
  const chart = lastNDays(14, today).map((d) => ({ day: formatDay(d, { day: 'numeric' }), total: totals.get(d) ?? 0 }));
  const todayLogs = logs.filter((l) => l.date === today).sort((a, b) => b.at - a.at);

  return (
    <Sheet title={`${habit.icon} ${habit.name}`} onClose={onClose}>
      <div className="stats">
        <div>
          <small className="muted">Racha actual</small>
          <strong>🔥 {currentStreak(habit, logs, today)} días</strong>
        </div>
        <div>
          <small className="muted">Mejor racha</small>
          <strong>{bestStreak(habit, logs, today)} días</strong>
        </div>
        {habit.kind === 'bad' && (
          <div>
            <small className="muted">Días limpios</small>
            <strong>{cleanDays(habit, logs, today)}</strong>
          </div>
        )}
      </div>
      <h3>Últimas 18 semanas</h3>
      <Heatmap cells={heatmap(habit, logs, days, today)} color={habit.color} />
      <h3>Últimos 14 días</h3>
      <div className="chart">
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={chart}>
            <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={11} />
            <YAxis width={28} tickLine={false} axisLine={false} fontSize={11} allowDecimals={false} />
            <Tooltip formatter={(v) => [`${formatAmount(Number(v))} ${habit.unit}`, 'Total']} />
            <ReferenceLine y={habit.target} stroke="currentColor" strokeDasharray="4 4" />
            <Bar dataKey="total" fill={habit.color} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {todayLogs.length > 0 && (
        <>
          <h3>Registros de hoy</h3>
          <ul className="plain-list">
            {todayLogs.map((l) => (
              <li key={l.id}>
                <span>
                  +{formatAmount(l.amount)} {habit.unit} · {formatTime(l.at)}
                </span>
                <button className="link danger" onClick={() => void db.habitLogs.delete(l.id!)}>
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <button className="btn" onClick={onEdit}>
        Editar o archivar
      </button>
    </Sheet>
  );
}
