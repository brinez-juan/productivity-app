import { describe, expect, it } from 'vitest';
import { toCsv } from './csv';

describe('CSV', () => {
  it('escapa comas, comillas y saltos de línea', () => {
    const csv = toCsv(['nota', 'monto'], [['Tacos, refresco', 125.5], ['Dijo "hola"', 1], ['a\nb', null]]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"Tacos, refresco",125.5');
    expect(csv).toContain('"Dijo ""hola""",1');
    expect(csv).toContain('"a\nb",');
  });
});
