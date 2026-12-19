import type { ExpenseType } from '../types';

export const EXPENSE_TYPES: { id: ExpenseType; label: string }[] = [
  { id: 'hormiga', label: '🐜 Hormiga' },
  { id: 'importante', label: '⭐ Importante' },
  { id: 'fijo', label: '📌 Fijo' },
];
