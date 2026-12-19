// El dinero se guarda SIEMPRE en centavos enteros: $125.50 → 12550.
// En JavaScript 0.1 + 0.2 !== 0.3, así que nunca se suman decimales.

export type Cents = number;

/**
 * Convierte lo que escribe el usuario ("125.5", "1,250.50", "$80") a centavos.
 * Devuelve null si no es un monto válido. No usa aritmética de punto flotante.
 */
export function parseToCents(input: string): Cents | null {
  const cleaned = input.trim().replace(/[$\s]/g, '').replace(/,/g, '');
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned) && !/^\.\d{1,2}$/.test(cleaned)) return null;
  const [intPart, decPart = ''] = cleaned.split('.');
  const cents = Number(intPart || '0') * 100 + Number(decPart.padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}

const formatter = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

export function formatCents(cents: Cents): string {
  return formatter.format(cents / 100);
}

/** Monto para precargar un input (sin símbolo): 12550 → "125.50". */
export function centsToInput(cents: Cents): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}
