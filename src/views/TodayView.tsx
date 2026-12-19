import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { addDays, formatDay, formatTime, monthKey } from '../lib/dates';
import { formatCents } from '../lib/money';
import { budgetStatuses, monthlyExpenses } from '../lib/finance';
import { formatDuration, isComplete, nightsBetween, openSleep, sleepMinutes } from '../lib/sleep';
import { periodForHour, routineProgress } from '../lib/routine';
import { startSleep } from '../actions';
import { HabitCard } from '../components/HabitCard';
import { ProgressBar } from '../components/ProgressBar';
import { TransactionForm } from '../components/TransactionForm';
import { WakeSheet } from './SleepView';
import { ChevronRight, Moon, Plus, Sun } from 'lucide-react';

export function TodayView({ today, onNavigate }: { today: string; onNavigate: (tab: string) => void }) {
  const habits = useLiveQuery(() => db.habits.orderBy('order').filter((h) => !h.archived).toArray(), []);
  // Solo los últimos ~13 meses para calcular rachas sin cargar todo el historial.
  const habitLogs = useLiveQuery(() => db.habitLogs.where('date').aboveOrEqual(addDays(today, -400)).toArray(), [today]);
  const sleepLogs = useLiveQuery(() => db.sleepLogs.orderBy('bedAt').reverse().limit(30).toArray(), []);
  const month = monthKey(today);
  const monthTxs = useLiveQuery(() => db.transactions.where('date').startsWith(month).toArray(), [month]);
  const budgets = useLiveQuery(() => db.budgets.where('month').equals(month).toArray(), [month]);
  const routineItems = useLiveQuery(() => db.routineItems.toArray(), []);
  const routineChecks = useLiveQuery(() => db.routineChecks.where('date').equals(today).toArray(), [today]);
  const [adding, setAdding] = useState(false);
  const [waking, setWaking] = useState(false);

  const period = periodForHour(new Date().getHours());
  const routine = routineProgress(routineItems ?? [], routineChecks ?? [], period, today);
  const open = openSleep(sleepLogs ?? []);
  const lastNight = nightsBetween(sleepLogs ?? [], today, today).at(-1);
  const lastCompleted = (sleepLogs ?? []).filter(isComplete)[0];
  const spentToday = (monthTxs ?? []).filter((t) => t.kind === 'expense' && t.date === today).reduce((s, t) => s + t.amount, 0);
  const spentMonth = monthlyExpenses(monthTxs ?? [], month);
  const totalBudget = budgetStatuses(budgets ?? [], monthTxs ?? [], month).find((b) => b.budget.categoryId === undefined);

  return (
    <div className="view">
      <header className="view-header">
        <p className="muted">{formatDay(today, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>Hoy</h1>
      </header>

      <button className="card routine-card" onClick={() => onNavigate('rutina')}>
        <div>
          <strong>{period === 'morning' ? 'Rutina de mañana' : 'Rutina de noche'}</strong>
          <small className="muted">{routine.complete ? 'Completa' : `${routine.done} de ${routine.total}`}</small>
        </div>
        <ChevronRight className="card-chevron" size={18} strokeWidth={1.75} aria-hidden="true" />
        <ProgressBar ratio={routine.total ? routine.done / routine.total : 0} />
      </button>

      <section>
        <div className="section-title">
          <h2>Hábitos</h2>
        </div>
        {habits?.length === 0 && (
          <button className="btn" onClick={() => onNavigate('habitos')}>
            Crear hábito
          </button>
        )}
        <div className="habit-list">
          {habits?.map((h) => <HabitCard key={h.id} habit={h} logs={habitLogs ?? []} today={today} />)}
        </div>
      </section>

      <section className="card">
        <div className="section-title">
          <h2>Sueño</h2>
          <button className="link" onClick={() => onNavigate('sueno')}>
            Ver sueño
          </button>
        </div>
        {open ? (
          <>
            <p className="muted">Dormido desde las {formatTime(open.bedAt)}</p>
            <button className="btn primary big" onClick={() => setWaking(true)}>
              <Sun size={20} strokeWidth={1.75} aria-hidden="true" />
              Me desperté
            </button>
          </>
        ) : (
          <>
            <p className="muted">
              {lastNight
                ? `Anoche: ${formatDuration(sleepMinutes(lastNight))}`
                : lastCompleted
                  ? `Última noche: ${formatDuration(sleepMinutes(lastCompleted))}`
                  : 'Sin registros'}
            </p>
            <button className="btn big" onClick={() => void startSleep()}>
              <Moon size={20} strokeWidth={1.75} aria-hidden="true" />
              Me voy a dormir
            </button>
          </>
        )}
      </section>

      <section className="card">
        <div className="section-title">
          <h2>Dinero</h2>
          <button className="link" onClick={() => onNavigate('finanzas')}>
            Ver dinero
          </button>
        </div>
        <div className="stats">
          <div>
            <small className="muted">Gastado hoy</small>
            <strong>{formatCents(spentToday)}</strong>
          </div>
          <div>
            <small className="muted">Este mes</small>
            <strong>{formatCents(spentMonth)}</strong>
          </div>
        </div>
        {totalBudget && (
          <>
            <ProgressBar ratio={totalBudget.ratio} tone={totalBudget.over ? 'bad' : totalBudget.ratio > 0.85 ? 'warn' : 'ok'} label="Presupuesto del mes" />
            <small className="muted">
              {totalBudget.over ? `Excedido por ${formatCents(-totalBudget.remaining)}` : `Quedan ${formatCents(totalBudget.remaining)}`}
            </small>
          </>
        )}
      </section>

      <button className="fab" onClick={() => setAdding(true)} aria-label="Registrar movimiento">
        <Plus size={24} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {adding && <TransactionForm onClose={() => setAdding(false)} />}
      {waking && open && <WakeSheet log={open} onClose={() => setWaking(false)} />}
    </div>
  );
}
