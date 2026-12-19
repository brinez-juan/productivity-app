import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bar, BarChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { db } from '../db';
import type { SleepLog } from '../types';
import { addDays, formatDay, formatTime, fromLocalInputValue, lastNDays, toLocalInputValue } from '../lib/dates';
import {
  averageHours,
  consistency,
  formatDuration,
  isComplete,
  nightDate,
  nightsBetween,
  openSleep,
  sleepHours,
  sleepMinutes,
  weeklySleepDebt,
} from '../lib/sleep';
import { saveSleep, startSleep, wakeUp } from '../actions';
import { Sheet } from '../components/Sheet';
import { useSleepTarget } from '../hooks';

export function SleepView({ today }: { today: string }) {
  const logs = useLiveQuery(() => db.sleepLogs.orderBy('bedAt').reverse().toArray(), []);
  const target = useSleepTarget();
  const [waking, setWaking] = useState(false);
  const [editing, setEditing] = useState<SleepLog | 'new' | null>(null);

  const all = logs ?? [];
  const open = openSleep(all);
  const week = nightsBetween(all, addDays(today, -6), today);
  const avg = averageHours(week);
  const cons = consistency(week);
  const debt = weeklySleepDebt(all, today, target);
  const byDate = new Map(all.filter(isComplete).map((n) => [nightDate(n), n]));
  const chart = lastNDays(14, today).map((d) => {
    const n = byDate.get(d);
    return { day: formatDay(d, { day: 'numeric' }), horas: n ? Math.round(sleepHours(n) * 10) / 10 : 0 };
  });

  return (
    <div className="view">
      <header className="view-header row-between">
        <h1>Sueño</h1>
        <button className="btn small" onClick={() => setEditing('new')}>
          + Noche
        </button>
      </header>

      <section className="card center">
        {open ? (
          <>
            <p>Dormido desde las {formatTime(open.bedAt)}</p>
            <button className="btn primary big" onClick={() => setWaking(true)}>
              ☀️ Me desperté
            </button>
          </>
        ) : (
          <button className="btn primary big" onClick={() => void startSleep()}>
            🌙 Me voy a dormir
          </button>
        )}
        <small className="muted">¿Se te olvidó? Toca una noche abajo para editar la hora.</small>
      </section>

      <section className="stats card">
        <div>
          <small className="muted">Promedio 7 días</small>
          <strong>{avg === null ? '—' : formatDuration(avg * 60)}</strong>
        </div>
        <div>
          <small className="muted">Deuda semanal</small>
          <strong className={debt > 3 ? 'text-bad' : ''}>{formatDuration(debt * 60)}</strong>
        </div>
        <div>
          <small className="muted">Consistencia</small>
          <strong>{cons ? `±${cons.bedtimeSdMin} min` : '—'}</strong>
        </div>
      </section>
      <p className="hint">
        Meta: {target} h por noche. Consistencia = cuánto varía tu hora de dormir; abajo de ±30 min es muy bueno.
      </p>

      <section className="card">
        <h2>Últimas 2 semanas</h2>
        <div className="chart">
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={chart}>
              <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={11} />
              <YAxis width={28} tickLine={false} axisLine={false} fontSize={11} domain={[0, 12]} />
              <Tooltip formatter={(v) => [`${v} h`, 'Dormiste']} />
              <ReferenceLine y={target} stroke="currentColor" strokeDasharray="4 4" />
              <Bar dataKey="horas" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section>
        <h2>Historial</h2>
        <ul className="plain-list">
          {all.slice(0, 30).map((l) => (
            <li key={l.id}>
              <button className="list-button" onClick={() => setEditing(l)}>
                <span>
                  {isComplete(l) ? formatDay(nightDate(l)) : 'En curso'} · {formatTime(l.bedAt)} → {l.wakeAt ? formatTime(l.wakeAt) : '…'}
                </span>
                <span className="muted">
                  {isComplete(l) ? formatDuration(sleepMinutes(l)) : ''} {l.quality ? '★'.repeat(l.quality) : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {waking && open && <WakeSheet log={open} onClose={() => setWaking(false)} />}
      {editing && <SleepForm log={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** Al despertar: hora (ajustable) y calidad 1–5 con un tap. */
export function WakeSheet({ log, onClose }: { log: SleepLog; onClose: () => void }) {
  const [wakeAt, setWakeAt] = useState(() => toLocalInputValue(Date.now()));
  const save = async (quality?: 1 | 2 | 3 | 4 | 5) => {
    await wakeUp(log, fromLocalInputValue(wakeAt));
    if (quality && log.id !== undefined) await db.sleepLogs.update(log.id, { quality });
    onClose();
  };
  return (
    <Sheet title="Buenos días ☀️" onClose={onClose}>
      <div className="form">
        <label>
          Hora de despertar
          <input type="datetime-local" value={wakeAt} onChange={(e) => setWakeAt(e.target.value)} />
        </label>
        <p>¿Cómo dormiste?</p>
        <div className="quality">
          {([1, 2, 3, 4, 5] as const).map((q) => (
            <button key={q} className="chip" onClick={() => void save(q)} aria-label={`Calidad ${q} de 5`}>
              {['😫', '😕', '😐', '🙂', '😄'][q - 1]}
              <small>{q}</small>
            </button>
          ))}
        </div>
        <button className="btn ghost" onClick={() => void save()}>
          Guardar sin calificar
        </button>
      </div>
    </Sheet>
  );
}

function SleepForm({ log, onClose }: { log?: SleepLog; onClose: () => void }) {
  const defaultBed = new Date();
  defaultBed.setDate(defaultBed.getDate() - 1);
  defaultBed.setHours(23, 0, 0, 0);
  const defaultWake = new Date();
  defaultWake.setHours(7, 0, 0, 0);

  const [bed, setBed] = useState(toLocalInputValue(log?.bedAt ?? defaultBed.getTime()));
  const [wake, setWake] = useState(log?.wakeAt ? toLocalInputValue(log.wakeAt) : log ? '' : toLocalInputValue(defaultWake.getTime()));
  const [quality, setQuality] = useState<SleepLog['quality']>(log?.quality);
  const [note, setNote] = useState(log?.note ?? '');
  const [error, setError] = useState('');

  return (
    <Sheet title={log ? 'Editar noche' : 'Agregar noche'} onClose={onClose}>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          const bedAt = fromLocalInputValue(bed);
          const wakeAt = wake ? fromLocalInputValue(wake) : undefined;
          if (Number.isNaN(bedAt)) return setError('Revisa la hora de acostarte.');
          if (wakeAt !== undefined && (Number.isNaN(wakeAt) || wakeAt <= bedAt)) return setError('La hora de despertar debe ser después de la de acostarte.');
          if (wakeAt !== undefined && wakeAt - bedAt > 20 * 3_600_000) return setError('Más de 20 horas parece un error; revisa las fechas.');
          await saveSleep({ id: log?.id, bedAt, wakeAt, quality, note: note.trim() || undefined });
          onClose();
        }}
      >
        <label>
          Me acosté
          <input type="datetime-local" value={bed} onChange={(e) => setBed(e.target.value)} />
        </label>
        <label>
          Me desperté
          <input type="datetime-local" value={wake} onChange={(e) => setWake(e.target.value)} />
        </label>
        <div className="quality">
          {([1, 2, 3, 4, 5] as const).map((q) => (
            <button type="button" key={q} className={`chip${quality === q ? ' active' : ''}`} onClick={() => setQuality(q)} aria-label={`Calidad ${q}`}>
              {['😫', '😕', '😐', '🙂', '😄'][q - 1]}
            </button>
          ))}
        </div>
        <label>
          Nota (opcional)
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. café tarde, desvelo" />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary">Guardar</button>
        {log?.id !== undefined && (
          <button
            type="button"
            className="btn danger"
            onClick={async () => {
              if (confirm('¿Borrar esta noche?')) {
                await db.sleepLogs.delete(log.id!);
                onClose();
              }
            }}
          >
            Borrar
          </button>
        )}
      </form>
    </Sheet>
  );
}
