import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { addTransaction } from '../actions';
import { centsToInput, parseToCents } from '../lib/money';
import { frequentCategoryIds } from '../lib/finance';
import { todayKey } from '../lib/dates';
import type { ExpenseType, Transaction, TransactionKind } from '../types';
import { EXPENSE_TYPES } from '../lib/labels';
import { Sheet } from './Sheet';

const KIND_LABEL: Record<TransactionKind, string> = { expense: 'Gasto', income: 'Ingreso', transfer: 'Transferencia' };

/** Registrar un movimiento en menos de 5 segundos: monto → categoría → Guardar. */
export function TransactionForm({ tx, onClose }: { tx?: Transaction; onClose: () => void }) {
  const accounts = useLiveQuery(() => db.accounts.orderBy('order').filter((a) => !a.archived).toArray(), []);
  const categories = useLiveQuery(() => db.categories.filter((c) => !c.archived).toArray(), []);
  const recentTxs = useLiveQuery(() => db.transactions.orderBy('date').reverse().limit(300).toArray(), []);
  const lastAccountId = useLiveQuery(async () => (await db.settings.get('lastAccountId'))?.value as number | undefined, []);

  const [kind, setKind] = useState<TransactionKind>(tx?.kind ?? 'expense');
  const [amount, setAmount] = useState(tx ? centsToInput(tx.amount) : '');
  const [categoryId, setCategoryId] = useState<number | undefined>(tx?.categoryId);
  const [accountId, setAccountId] = useState<number | undefined>(tx?.accountId);
  const [toAccountId, setToAccountId] = useState<number | undefined>(tx?.toAccountId);
  const [expenseType, setExpenseType] = useState<ExpenseType | undefined>(tx?.expenseType);
  const [date, setDate] = useState(tx?.date ?? todayKey());
  const [note, setNote] = useState(tx?.note ?? '');
  const [error, setError] = useState('');

  const effectiveAccount = accountId ?? (accounts?.some((a) => a.id === lastAccountId) ? lastAccountId : accounts?.[0]?.id);

  const sortedCategories = useMemo(() => {
    if (!categories || kind === 'transfer') return [];
    const ofKind = categories.filter((c) => c.kind === kind);
    const freq = frequentCategoryIds(recentTxs ?? [], kind, 50);
    return [...ofKind].sort((a, b) => {
      const ia = freq.indexOf(a.id!);
      const ib = freq.indexOf(b.id!);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
  }, [categories, recentTxs, kind]);

  const pickCategory = (id: number) => {
    setCategoryId(id);
    if (!expenseType && kind === 'expense') {
      const last = recentTxs?.find((t) => t.categoryId === id && t.expenseType);
      setExpenseType(last?.expenseType ?? 'hormiga');
    }
  };

  const save = async () => {
    const cents = parseToCents(amount);
    if (!cents) return setError('Escribe un monto válido (ej. 125.50).');
    if (effectiveAccount === undefined) return setError('Primero crea una cuenta.');
    if (kind === 'transfer' && (toAccountId === undefined || toAccountId === effectiveAccount))
      return setError('Elige una cuenta destino distinta.');
    if (kind !== 'transfer' && categoryId === undefined) return setError('Elige una categoría.');
    await addTransaction({
      id: tx?.id,
      kind,
      amount: cents,
      date,
      accountId: effectiveAccount,
      toAccountId: kind === 'transfer' ? toAccountId : undefined,
      categoryId: kind === 'transfer' ? undefined : categoryId,
      expenseType: kind === 'expense' ? (expenseType ?? 'hormiga') : undefined,
      note: note.trim() || undefined,
      recurringId: tx?.recurringId,
    });
    onClose();
  };

  return (
    <Sheet title={tx ? 'Editar movimiento' : 'Nuevo movimiento'} onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="segmented" role="radiogroup" aria-label="Tipo de movimiento">
          {(Object.keys(KIND_LABEL) as TransactionKind[]).map((k) => (
            <button
              type="button"
              key={k}
              role="radio"
              aria-checked={kind === k}
              className={kind === k ? 'active' : ''}
              onClick={() => {
                setKind(k);
                setCategoryId(undefined);
              }}
            >
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
        <label className="amount-input">
          <span>$</span>
          <input autoFocus inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Monto" />
        </label>

        {kind !== 'transfer' && (
          <div className="chips" role="radiogroup" aria-label="Categoría">
            {sortedCategories.map((c) => (
              <button type="button" key={c.id} role="radio" aria-checked={categoryId === c.id} className={`chip${categoryId === c.id ? ' active' : ''}`} onClick={() => pickCategory(c.id!)}>
                {c.icon} {c.name}
              </button>
            ))}
          </div>
        )}

        {kind === 'expense' && (
          <div className="segmented small" role="radiogroup" aria-label="Tipo de gasto">
            {EXPENSE_TYPES.map((t) => (
              <button type="button" key={t.id} role="radio" aria-checked={(expenseType ?? 'hormiga') === t.id} className={(expenseType ?? 'hormiga') === t.id ? 'active' : ''} onClick={() => setExpenseType(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        )}

        <div className="row">
          <label>
            {kind === 'transfer' ? 'Desde' : 'Cuenta'}
            <select value={effectiveAccount ?? ''} onChange={(e) => setAccountId(Number(e.target.value))}>
              {accounts?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          {kind === 'transfer' ? (
            <label>
              Hacia
              <select value={toAccountId ?? ''} onChange={(e) => setToAccountId(Number(e.target.value))}>
                <option value="" disabled>
                  Elige…
                </option>
                {accounts
                  ?.filter((a) => a.id !== effectiveAccount)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
            </label>
          ) : (
            <label>
              Fecha
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
          )}
        </div>
        {kind === 'transfer' && (
          <label>
            Fecha
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        )}
        <label>
          Nota (opcional)
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej. tacos con el equipo" />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary">Guardar</button>
        {tx?.id !== undefined && (
          <button
            type="button"
            className="btn danger"
            onClick={async () => {
              if (confirm('¿Borrar este movimiento? Se recalculan los saldos.')) {
                await db.transactions.delete(tx.id!);
                onClose();
              }
            }}
          >
            Borrar movimiento
          </button>
        )}
      </form>
    </Sheet>
  );
}
