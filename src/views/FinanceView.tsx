import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { db } from '../db';
import type { Account, AccountKind, Budget, Category, Frequency, Recurring, Transaction } from '../types';
import { addMonths, formatDay, formatMonth, fromDateKey, monthKey, todayKey } from '../lib/dates';
import { centsToInput, formatCents, parseToCents } from '../lib/money';
import { accountBalance, budgetStatuses, expensesByCategory, expensesByType, monthlyExpenses, monthlyIncome, netWorth, txsInMonth } from '../lib/finance';
import { frequencyLabel } from '../lib/recurring';
import { runRecurring, saveRecurring } from '../actions';
import { TransactionForm } from '../components/TransactionForm';
import { EXPENSE_TYPES } from '../lib/labels';
import { ProgressBar } from '../components/ProgressBar';
import { Sheet } from '../components/Sheet';

type Tab = 'movs' | 'cuentas' | 'presupuesto' | 'fijos' | 'categorias';
const TABS: { id: Tab; label: string }[] = [
  { id: 'movs', label: 'Movimientos' },
  { id: 'cuentas', label: 'Cuentas' },
  { id: 'presupuesto', label: 'Presupuesto' },
  { id: 'fijos', label: 'Fijos' },
  { id: 'categorias', label: 'Categorías' },
];
const ACCOUNT_KIND: Record<AccountKind, string> = { debit: 'Débito', credit: 'Crédito', cash: 'Efectivo', investment: 'Inversión' };
const TYPE_COLORS = { hormiga: '#f59e0b', importante: '#3b82f6', fijo: '#64748b', 'sin tipo': '#cbd5e1' };

export function FinanceView({ today }: { today: string }) {
  const [tab, setTab] = useState<Tab>('movs');
  const [month, setMonth] = useState(monthKey(today));
  const [adding, setAdding] = useState<Transaction | 'new' | null>(null);
  const accounts = useLiveQuery(() => db.accounts.orderBy('order').toArray(), []);
  const categories = useLiveQuery(() => db.categories.toArray(), []);
  const txs = useLiveQuery(() => db.transactions.toArray(), []);
  const budgets = useLiveQuery(() => db.budgets.where('month').equals(month).toArray(), [month]);

  const all = txs ?? [];
  const catById = new Map((categories ?? []).map((c) => [c.id!, c]));
  const accById = new Map((accounts ?? []).map((a) => [a.id!, a]));

  return (
    <div className="view">
      <header className="view-header">
        <h1>Dinero</h1>
        <div className="month-picker">
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, -1))} aria-label="Mes anterior">
            ‹
          </button>
          <span>{formatMonth(month)}</span>
          <button className="icon-btn" onClick={() => setMonth(addMonths(month, 1))} aria-label="Mes siguiente">
            ›
          </button>
        </div>
      </header>

      <section className="stats card">
        <div>
          <small className="muted">Ingresos</small>
          <strong className="text-ok">{formatCents(monthlyIncome(all, month))}</strong>
        </div>
        <div>
          <small className="muted">Gastos</small>
          <strong>{formatCents(monthlyExpenses(all, month))}</strong>
        </div>
        <div>
          <small className="muted">Patrimonio</small>
          <strong>{formatCents(netWorth(accounts ?? [], all))}</strong>
        </div>
      </section>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'movs' && <Movements txs={txsInMonth(all, month)} month={month} catById={catById} accById={accById} onEdit={setAdding} />}
      {tab === 'cuentas' && <Accounts accounts={accounts ?? []} txs={all} />}
      {tab === 'presupuesto' && <Budgets month={month} budgets={budgets ?? []} txs={all} categories={categories ?? []} />}
      {tab === 'fijos' && <RecurringList accById={accById} catById={catById} accounts={accounts ?? []} categories={categories ?? []} />}
      {tab === 'categorias' && <Categories categories={categories ?? []} />}

      <button className="fab" onClick={() => setAdding('new')} aria-label="Registrar movimiento">
        +
      </button>
      {adding && <TransactionForm tx={adding === 'new' ? undefined : adding} onClose={() => setAdding(null)} />}
    </div>
  );
}

function Movements({
  txs,
  month,
  catById,
  accById,
  onEdit,
}: {
  txs: Transaction[];
  month: string;
  catById: Map<number, Category>;
  accById: Map<number, Account>;
  onEdit: (t: Transaction) => void;
}) {
  const byType = expensesByType(txs, month);
  const pie = (Object.keys(byType) as (keyof typeof byType)[]).filter((k) => byType[k] > 0).map((k) => ({ name: k, value: byType[k] }));
  const byCat = [...expensesByCategory(txs, month).entries()].sort((a, b) => b[1] - a[1]);
  const sorted = [...txs].sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1));

  return (
    <>
      {pie.length > 0 && (
        <section className="card">
          <h2>Hormiga vs. importante vs. fijo</h2>
          <div className="pie-row">
            <ResponsiveContainer width={140} height={140}>
              <PieChart>
                <Pie data={pie} dataKey="value" nameKey="name" innerRadius={38} outerRadius={64} paddingAngle={2}>
                  {pie.map((p) => (
                    <Cell key={p.name} fill={TYPE_COLORS[p.name]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => formatCents(Number(v))} />
              </PieChart>
            </ResponsiveContainer>
            <ul className="legend">
              {pie.map((p) => (
                <li key={p.name}>
                  <span className="dot" style={{ background: TYPE_COLORS[p.name] }} />
                  {EXPENSE_TYPES.find((t) => t.id === p.name)?.label ?? 'Sin tipo'}: <strong>{formatCents(p.value)}</strong>
                </li>
              ))}
            </ul>
          </div>
          <h3>Por categoría</h3>
          <ul className="plain-list">
            {byCat.map(([id, amount]) => {
              const c = id === 'none' ? undefined : catById.get(id);
              return (
                <li key={String(id)}>
                  <span>
                    {c?.icon ?? '❔'} {c?.name ?? 'Sin categoría'}
                  </span>
                  <strong>{formatCents(amount)}</strong>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {sorted.length === 0 && <p className="muted center">Sin movimientos este mes. Toca + para registrar uno.</p>}
      <ul className="tx-list">
        {sorted.map((t) => {
          const c = t.categoryId !== undefined ? catById.get(t.categoryId) : undefined;
          const title = t.kind === 'transfer' ? `${accById.get(t.accountId)?.name ?? '?'} → ${accById.get(t.toAccountId!)?.name ?? '?'}` : `${c?.icon ?? ''} ${c?.name ?? 'Sin categoría'}`;
          return (
            <li key={t.id}>
              <button className="list-button" onClick={() => onEdit(t)}>
                <span>
                  <strong>{title}</strong>
                  <small className="muted">
                    {formatDay(t.date)}
                    {t.kind !== 'transfer' && ` · ${accById.get(t.accountId)?.name ?? ''}`}
                    {t.expenseType && ` · ${t.expenseType}`}
                    {t.recurringId !== undefined && ' · 🔁'}
                    {t.note && ` · ${t.note}`}
                  </small>
                </span>
                <span className={t.kind === 'income' ? 'text-ok' : t.kind === 'transfer' ? 'muted' : ''}>
                  {t.kind === 'income' ? '+' : t.kind === 'expense' ? '−' : ''}
                  {formatCents(t.amount)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Accounts({ accounts, txs }: { accounts: Account[]; txs: Transaction[] }) {
  const [editing, setEditing] = useState<Account | 'new' | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const visible = accounts.filter((a) => showArchived || !a.archived);
  return (
    <>
      <ul className="tx-list">
        {visible.map((a) => {
          const bal = accountBalance(a, txs);
          return (
            <li key={a.id}>
              <button className="list-button" onClick={() => setEditing(a)}>
                <span>
                  <strong>{a.name}</strong>
                  <small className="muted">
                    {ACCOUNT_KIND[a.kind]}
                    {a.archived && ' · archivada'}
                    {a.kind === 'credit' && a.creditLimit ? ` · disponible ${formatCents(a.creditLimit + bal)}` : ''}
                    {a.kind === 'credit' && a.cutoffDay ? ` · corte día ${a.cutoffDay}` : ''}
                  </small>
                </span>
                <strong className={bal < 0 ? 'text-bad' : ''}>{a.kind === 'credit' && bal < 0 ? `Debes ${formatCents(-bal)}` : formatCents(bal)}</strong>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="hint">Para pagar la tarjeta usa una transferencia de Débito → Crédito. Así no cuenta doble como gasto.</p>
      <div className="row">
        <button className="btn" onClick={() => setEditing('new')}>
          + Cuenta
        </button>
        {accounts.some((a) => a.archived) && (
          <button className="btn ghost" onClick={() => setShowArchived((s) => !s)}>
            {showArchived ? 'Ocultar archivadas' : 'Ver archivadas'}
          </button>
        )}
      </div>
      {editing && <AccountForm account={editing === 'new' ? undefined : editing} order={accounts.length} onClose={() => setEditing(null)} />}
    </>
  );
}

function AccountForm({ account, order, onClose }: { account?: Account; order: number; onClose: () => void }) {
  const [name, setName] = useState(account?.name ?? '');
  const [kind, setKind] = useState<AccountKind>(account?.kind ?? 'debit');
  const [initial, setInitial] = useState(account ? centsToInput(Math.abs(account.initialBalance)) : '0');
  const [initialIsDebt, setInitialIsDebt] = useState((account?.initialBalance ?? 0) < 0);
  const [limit, setLimit] = useState(account?.creditLimit ? centsToInput(account.creditLimit) : '');
  const [cutoff, setCutoff] = useState(account?.cutoffDay ? String(account.cutoffDay) : '');
  const [error, setError] = useState('');

  return (
    <Sheet title={account ? 'Editar cuenta' : 'Nueva cuenta'} onClose={onClose}>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          const cents = parseToCents(initial || '0');
          if (!name.trim()) return setError('Ponle nombre.');
          if (cents === null) return setError('Saldo inicial inválido.');
          const lim = limit ? parseToCents(limit) : undefined;
          if (lim === null) return setError('Límite inválido.');
          const day = cutoff ? Number(cutoff) : undefined;
          if (day !== undefined && (!Number.isInteger(day) || day < 1 || day > 31)) return setError('El día de corte va de 1 a 31.');
          await db.accounts.put({
            id: account?.id,
            name: name.trim(),
            kind,
            initialBalance: initialIsDebt ? -cents : cents,
            creditLimit: kind === 'credit' ? lim : undefined,
            cutoffDay: kind === 'credit' ? day : undefined,
            archived: account?.archived ?? false,
            order: account?.order ?? order,
          });
          onClose();
        }}
      >
        <label>
          Nombre
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Nu, BBVA, Cartera" />
        </label>
        <label>
          Tipo
          <select value={kind} onChange={(e) => setKind(e.target.value as AccountKind)}>
            {(Object.keys(ACCOUNT_KIND) as AccountKind[]).map((k) => (
              <option key={k} value={k}>
                {ACCOUNT_KIND[k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Saldo inicial
          <input inputMode="decimal" value={initial} onChange={(e) => setInitial(e.target.value)} />
        </label>
        {kind === 'credit' && (
          <>
            <label className="check">
              <input type="checkbox" checked={initialIsDebt} onChange={(e) => setInitialIsDebt(e.target.checked)} /> El saldo inicial es deuda
            </label>
            <div className="row">
              <label>
                Límite de crédito
                <input inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} />
              </label>
              <label>
                Día de corte
                <input inputMode="numeric" value={cutoff} onChange={(e) => setCutoff(e.target.value)} />
              </label>
            </div>
          </>
        )}
        {error && <p className="error">{error}</p>}
        <button className="btn primary">Guardar</button>
        {account?.id !== undefined && (
          <button
            type="button"
            className="btn ghost"
            onClick={async () => {
              await db.accounts.update(account.id!, { archived: !account.archived });
              onClose();
            }}
          >
            {account.archived ? 'Desarchivar' : 'Archivar (conserva su historial)'}
          </button>
        )}
      </form>
    </Sheet>
  );
}

function Budgets({ month, budgets, txs, categories }: { month: string; budgets: Budget[]; txs: Transaction[]; categories: Category[] }) {
  const [editing, setEditing] = useState<Budget | 'new' | null>(null);
  const statuses = budgetStatuses(budgets, txs, month).sort((a, b) => (a.budget.categoryId === undefined ? -1 : b.budget.categoryId === undefined ? 1 : 0));
  const catById = new Map(categories.map((c) => [c.id!, c]));

  const copyFromPrevious = async () => {
    const prev = await db.budgets.where('month').equals(addMonths(month, -1)).toArray();
    const existing = new Set(budgets.map((b) => b.categoryId ?? 'total'));
    await db.budgets.bulkAdd(prev.filter((b) => !existing.has(b.categoryId ?? 'total')).map((b) => ({ month, categoryId: b.categoryId, amount: b.amount })));
  };

  return (
    <>
      {statuses.length === 0 && <p className="muted center">Sin presupuesto para este mes.</p>}
      {statuses.map((s) => {
        const c = s.budget.categoryId !== undefined ? catById.get(s.budget.categoryId) : undefined;
        return (
          <button key={s.budget.id} className="card budget" onClick={() => setEditing(s.budget)}>
            <div className="row-between">
              <strong>{c ? `${c.icon} ${c.name}` : '💰 Total del mes'}</strong>
              <span className={s.over ? 'text-bad' : ''}>
                {formatCents(s.spent)} / {formatCents(s.budget.amount)}
              </span>
            </div>
            <ProgressBar ratio={s.ratio} tone={s.over ? 'bad' : s.ratio > 0.85 ? 'warn' : 'ok'} />
            <small className="muted">{s.over ? `Te pasaste por ${formatCents(-s.remaining)}` : `Quedan ${formatCents(s.remaining)}`}</small>
          </button>
        );
      })}
      <div className="row">
        <button className="btn" onClick={() => setEditing('new')}>
          + Presupuesto
        </button>
        <button className="btn ghost" onClick={() => void copyFromPrevious()}>
          Copiar del mes pasado
        </button>
      </div>
      {editing && <BudgetForm budget={editing === 'new' ? undefined : editing} month={month} categories={categories} taken={budgets} onClose={() => setEditing(null)} />}
    </>
  );
}

function BudgetForm({ budget, month, categories, taken, onClose }: { budget?: Budget; month: string; categories: Category[]; taken: Budget[]; onClose: () => void }) {
  const [categoryId, setCategoryId] = useState<string>(budget?.categoryId !== undefined ? String(budget.categoryId) : '');
  const [amount, setAmount] = useState(budget ? centsToInput(budget.amount) : '');
  const [error, setError] = useState('');
  const takenKeys = new Set(taken.filter((b) => b.id !== budget?.id).map((b) => (b.categoryId === undefined ? '' : String(b.categoryId))));

  return (
    <Sheet title={`Presupuesto · ${formatMonth(month)}`} onClose={onClose}>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          const cents = parseToCents(amount);
          if (!cents) return setError('Escribe un monto.');
          if (takenKeys.has(categoryId)) return setError('Ya hay un presupuesto para eso este mes.');
          await db.budgets.put({ id: budget?.id, month, categoryId: categoryId === '' ? undefined : Number(categoryId), amount: cents });
          onClose();
        }}
      >
        <label>
          ¿Para qué?
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">Total del mes</option>
            {categories
              .filter((c) => c.kind === 'expense' && !c.archived)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Monto
          <input autoFocus inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary">Guardar</button>
        {budget?.id !== undefined && (
          <button
            type="button"
            className="btn danger"
            onClick={async () => {
              await db.budgets.delete(budget.id!);
              onClose();
            }}
          >
            Quitar presupuesto
          </button>
        )}
      </form>
    </Sheet>
  );
}

function RecurringList({ accById, catById, accounts, categories }: { accById: Map<number, Account>; catById: Map<number, Category>; accounts: Account[]; categories: Category[] }) {
  const items = useLiveQuery(() => db.recurring.toArray(), []);
  const [editing, setEditing] = useState<Recurring | 'new' | null>(null);
  return (
    <>
      <p className="hint">Renta, suscripciones y pagos fijos: se definen una vez y se registran solos cuando llega su fecha.</p>
      {items?.length === 0 && <p className="muted center">Sin movimientos fijos.</p>}
      <ul className="tx-list">
        {items?.map((r) => (
          <li key={r.id}>
            <button className="list-button" onClick={() => setEditing(r)}>
              <span>
                <strong>
                  {r.template.categoryId !== undefined ? catById.get(r.template.categoryId)?.icon : '🔁'} {r.name}
                </strong>
                <small className="muted">
                  {frequencyLabel(r.frequency)} · {accById.get(r.template.accountId)?.name} · {r.active ? `próximo ${formatDay(r.nextDate)}` : 'pausado'}
                </small>
              </span>
              <span>{formatCents(r.template.amount)}</span>
            </button>
          </li>
        ))}
      </ul>
      <button className="btn" onClick={() => setEditing('new')}>
        + Fijo
      </button>
      {editing && <RecurringForm rec={editing === 'new' ? undefined : editing} accounts={accounts} categories={categories} onClose={() => setEditing(null)} />}
    </>
  );
}

function RecurringForm({ rec, accounts, categories, onClose }: { rec?: Recurring; accounts: Account[]; categories: Category[]; onClose: () => void }) {
  const active = accounts.filter((a) => !a.archived);
  const [name, setName] = useState(rec?.name ?? '');
  const [kind, setKind] = useState<'expense' | 'income'>(rec?.template.kind === 'income' ? 'income' : 'expense');
  const [amount, setAmount] = useState(rec ? centsToInput(rec.template.amount) : '');
  const [accountId, setAccountId] = useState<number | undefined>(rec?.template.accountId ?? active[0]?.id);
  const [categoryId, setCategoryId] = useState<number | undefined>(rec?.template.categoryId);
  const [frequency, setFrequency] = useState<Frequency>(rec?.frequency ?? 'monthly');
  const [nextDate, setNextDate] = useState(rec?.nextDate ?? todayKey());
  const [isActive, setIsActive] = useState(rec?.active ?? true);
  const [error, setError] = useState('');

  return (
    <Sheet title={rec ? 'Editar fijo' : 'Nuevo fijo'} onClose={onClose}>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          const cents = parseToCents(amount);
          if (!name.trim()) return setError('Ponle nombre (ej. Renta).');
          if (!cents) return setError('Escribe un monto.');
          if (accountId === undefined) return setError('Elige una cuenta.');
          await saveRecurring({
            id: rec?.id,
            name: name.trim(),
            template: { kind, amount: cents, accountId, categoryId, expenseType: kind === 'expense' ? 'fijo' : undefined, note: name.trim() },
            frequency,
            nextDate,
            anchorDay: fromDateKey(nextDate).getDate(),
            active: isActive,
          });
          await runRecurring();
          onClose();
        }}
      >
        <label>
          Nombre
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Renta, Spotify" />
        </label>
        <div className="segmented">
          <button type="button" className={kind === 'expense' ? 'active' : ''} onClick={() => setKind('expense')}>
            Gasto
          </button>
          <button type="button" className={kind === 'income' ? 'active' : ''} onClick={() => setKind('income')}>
            Ingreso
          </button>
        </div>
        <div className="row">
          <label>
            Monto
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
          </label>
          <label>
            Frecuencia
            <select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
              <option value="weekly">Semanal</option>
              <option value="monthly">Mensual</option>
              <option value="yearly">Anual</option>
            </select>
          </label>
        </div>
        <div className="row">
          <label>
            Cuenta
            <select value={accountId ?? ''} onChange={(e) => setAccountId(Number(e.target.value))}>
              {active.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Categoría
            <select value={categoryId ?? ''} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : undefined)}>
              <option value="">—</option>
              {categories
                .filter((c) => c.kind === kind && !c.archived)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <label>
          Próxima fecha
          <input type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} />
        </label>
        <p className="hint">Si la fecha ya pasó, se registra en cuanto guardes.</p>
        <label className="check">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> Activo
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary">Guardar</button>
      </form>
    </Sheet>
  );
}

function Categories({ categories }: { categories: Category[] }) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🏷️');
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  return (
    <>
      {(['expense', 'income'] as const).map((k) => (
        <section key={k}>
          <h3>{k === 'expense' ? 'Gastos' : 'Ingresos'}</h3>
          <div className="chips">
            {categories
              .filter((c) => c.kind === k)
              .map((c) => (
                <button
                  key={c.id}
                  className={`chip${c.archived ? ' archived' : ''}`}
                  onClick={() => void db.categories.update(c.id!, { archived: !c.archived })}
                  title={c.archived ? 'Toca para desarchivar' : 'Toca para archivar'}
                >
                  {c.icon} {c.name}
                </button>
              ))}
          </div>
        </section>
      ))}
      <p className="hint">Toca una categoría para archivarla o desarchivarla. Los movimientos viejos la conservan.</p>
      <form
        className="form card"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          await db.categories.add({ name: name.trim(), icon: icon || '🏷️', kind, archived: false });
          setName('');
        }}
      >
        <h3>Nueva categoría</h3>
        <div className="row">
          <label className="narrow">
            Ícono
            <input value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={4} />
          </label>
          <label>
            Nombre
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Gimnasio" />
          </label>
        </div>
        <div className="segmented">
          <button type="button" className={kind === 'expense' ? 'active' : ''} onClick={() => setKind('expense')}>
            Gasto
          </button>
          <button type="button" className={kind === 'income' ? 'active' : ''} onClick={() => setKind('income')}>
            Ingreso
          </button>
        </div>
        <button className="btn primary">Agregar</button>
      </form>
    </>
  );
}
