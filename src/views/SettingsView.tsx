import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { exportBackup, importBackup, setSetting } from '../actions';
import { downloadFile, toCsv } from '../lib/csv';
import { daysBetween, formatTime, toDateKey, todayKey } from '../lib/dates';
import { centsToInput } from '../lib/money';
import { isComplete, sleepHours } from '../lib/sleep';
import { useSleepTarget, useToday } from '../hooks';

export function SettingsView() {
  const target = useSleepTarget();
  const today = useToday();
  const lastBackup = useLiveQuery(async () => (await db.settings.get('lastBackupAt'))?.value as string | undefined, []);
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');

  const stamp = todayKey();

  const markBackup = () => setSetting('lastBackupAt', new Date().toISOString());

  const exportTransactions = async () => {
    const [txs, accounts, categories] = await Promise.all([db.transactions.orderBy('date').toArray(), db.accounts.toArray(), db.categories.toArray()]);
    const acc = new Map(accounts.map((a) => [a.id, a.name]));
    const cat = new Map(categories.map((c) => [c.id, c.name]));
    const kind = { expense: 'gasto', income: 'ingreso', transfer: 'transferencia' } as const;
    downloadFile(
      `finanzas-${stamp}.csv`,
      toCsv(
        ['fecha', 'tipo', 'monto', 'cuenta', 'cuenta_destino', 'categoria', 'tipo_gasto', 'nota', 'recurrente'],
        txs.map((t) => [t.date, kind[t.kind], centsToInput(t.amount), acc.get(t.accountId), t.toAccountId ? acc.get(t.toAccountId) : '', t.categoryId ? cat.get(t.categoryId) : '', t.expenseType, t.note, t.recurringId ? 'sí' : '']),
      ),
      'text/csv;charset=utf-8',
    );
    await markBackup();
  };

  const exportHabits = async () => {
    const [logs, habits] = await Promise.all([db.habitLogs.orderBy('at').toArray(), db.habits.toArray()]);
    const byId = new Map(habits.map((h) => [h.id, h]));
    downloadFile(
      `habitos-${stamp}.csv`,
      toCsv(
        ['fecha', 'hora', 'habito', 'tipo', 'cantidad', 'unidad'],
        logs.map((l) => {
          const h = byId.get(l.habitId);
          return [l.date, formatTime(l.at), h?.name, h?.kind === 'bad' ? 'malo' : 'bueno', l.amount, h?.unit];
        }),
      ),
      'text/csv;charset=utf-8',
    );
    await markBackup();
  };

  const exportSleep = async () => {
    const logs = (await db.sleepLogs.orderBy('bedAt').toArray()).filter(isComplete);
    downloadFile(
      `sueno-${stamp}.csv`,
      toCsv(
        ['noche_de', 'me_acoste', 'me_desperte', 'horas', 'calidad', 'nota'],
        logs.map((l) => [l.date, new Date(l.bedAt).toLocaleString('es-MX'), new Date(l.wakeAt).toLocaleString('es-MX'), sleepHours(l).toFixed(2), l.quality, l.note]),
      ),
      'text/csv;charset=utf-8',
    );
    await markBackup();
  };

  const exportJson = async () => {
    downloadFile(`respaldo-${stamp}.json`, JSON.stringify(await exportBackup()), 'application/json');
    await markBackup();
  };

  const restore = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      if (!confirm('Esto reemplaza TODOS los datos actuales con los del respaldo. ¿Continuar?')) return;
      await importBackup(data);
      setMessage('Respaldo restaurado.');
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'No se pudo leer el archivo.');
    }
  };

  const daysSinceBackup = lastBackup ? daysBetween(toDateKey(new Date(lastBackup)), today) : null;

  return (
    <div className="view">
      <header className="view-header">
        <h1>Ajustes</h1>
      </header>

      <section className="card">
        <h2>Respaldo</h2>
        <p className="hint">
          Tus datos viven solo en este dispositivo. Exporta un respaldo cada semana y guárdalo en Archivos o iCloud Drive.
          {daysSinceBackup === null ? ' Aún no has hecho ninguno.' : ` Último: hace ${daysSinceBackup} día${daysSinceBackup === 1 ? '' : 's'}.`}
        </p>
        <button className="btn primary" onClick={() => void exportJson()}>
          Respaldo completo (JSON)
        </button>
        <div className="row">
          <button className="btn" onClick={() => void exportTransactions()}>
            CSV dinero
          </button>
          <button className="btn" onClick={() => void exportHabits()}>
            CSV hábitos
          </button>
          <button className="btn" onClick={() => void exportSleep()}>
            CSV sueño
          </button>
        </div>
        <button className="btn ghost" onClick={() => fileRef.current?.click()}>
          Restaurar desde respaldo JSON
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void restore(f);
            e.target.value = '';
          }}
        />
        {message && <p className="hint">{message}</p>}
      </section>

      <section className="card">
        <h2>Sueño</h2>
        <label>
          Meta de horas por noche
          <input type="number" min={4} max={12} step={0.5} value={target} onChange={(e) => void setSetting('sleepTargetHours', Number(e.target.value) || 8)} />
        </label>
      </section>

      <section className="card">
        <h2>Instalar en iPhone</h2>
        <ol className="hint">
          <li>Abre la app en Safari.</li>
          <li>Toca Compartir y luego "Agregar a pantalla de inicio".</li>
          <li>Ábrela siempre desde el ícono: así funciona sin internet y Safari no borra tus datos.</li>
        </ol>
      </section>

      <p className="muted center small">Hábitos, sueño y finanzas · v1.0 · Sin cuentas, sin servidor, sin rastreo.</p>
    </div>
  );
}
