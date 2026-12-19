import { describe, expect, it } from 'vitest';
import { centsToInput, formatCents, parseToCents } from './money';

describe('dinero en centavos', () => {
  it('convierte texto a centavos sin errores de punto flotante', () => {
    expect(parseToCents('125.50')).toBe(12550);
    expect(parseToCents('125.5')).toBe(12550);
    expect(parseToCents('0.1')).toBe(10);
    expect(parseToCents('$1,250.99')).toBe(125099);
    expect(parseToCents('80')).toBe(8000);
    expect(parseToCents('.5')).toBe(50);
    expect(parseToCents('19.99')).toBe(1999);
  });

  it('rechaza montos inválidos', () => {
    expect(parseToCents('')).toBeNull();
    expect(parseToCents('abc')).toBeNull();
    expect(parseToCents('1.234')).toBeNull();
    expect(parseToCents('-5')).toBeNull();
  });

  it('0.1 + 0.2 sí da 0.3 en centavos', () => {
    expect(parseToCents('0.1')! + parseToCents('0.2')!).toBe(parseToCents('0.3'));
  });

  it('formatea en pesos y regresa a input', () => {
    expect(formatCents(12550)).toContain('125.50');
    expect(centsToInput(12550)).toBe('125.50');
    expect(centsToInput(5)).toBe('0.05');
  });
});
