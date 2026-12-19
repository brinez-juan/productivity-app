// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import App from './App';
import { db } from './db';

beforeAll(() => {
  // jsdom no trae ResizeObserver (lo usa Recharts).
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(async () => {
  cleanup();
  window.location.hash = '';
  // Borrar y reabrir vuelve a sembrar categorías, cuentas y rutina.
  await db.delete();
  await db.open();
});

describe('App (prueba de humo)', () => {
  it('abre en Hoy y navega a todas las secciones sin errores', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Hoy' })).toBeTruthy();
    for (const [tab, heading] of [
      ['Hábitos', 'Hábitos'],
      ['Sueño', 'Sueño'],
      ['Dinero', 'Dinero'],
      ['Rutina', 'Rutina'],
      ['Ajustes', 'Ajustes'],
    ]) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(tab) }));
      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeTruthy();
    }
  });

  it('no muestra ningún emoji en ninguna sección', async () => {
    const emoji = /\p{Extended_Pictographic}/u;
    render(<App />);
    await screen.findByRole('heading', { name: 'Hoy' });
    for (const tab of ['Hoy', 'Hábitos', 'Sueño', 'Dinero', 'Rutina', 'Ajustes']) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(tab) }));
      await screen.findByRole('heading', { level: 1, name: tab });
      await waitFor(() => expect(document.body.textContent).not.toMatch(emoji));
    }
  });

  it('crea un hábito y un tap suma 1', async () => {
    window.location.hash = 'habitos';
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Nuevo hábito' }));
    fireEvent.change(screen.getByPlaceholderText('Tomar agua'), { target: { value: 'Agua' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar hábito' }));
    const card = await screen.findByRole('button', { name: /Agua: 0 \/ 1 veces/ });
    await act(async () => {
      fireEvent.pointerDown(card, { clientX: 0, clientY: 0 });
      fireEvent.pointerUp(card);
    });
    await waitFor(async () => expect(await db.habitLogs.count()).toBe(1));
    expect(await screen.findByRole('button', { name: /Agua: 1 \/ 1 veces/ })).toBeTruthy();
  });

  it('registra dormir y despertar', async () => {
    window.location.hash = 'sueno';
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /Me voy a dormir/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Me desperté/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Calidad 4 de 5' }));
    await waitFor(async () => {
      const [log] = await db.sleepLogs.toArray();
      expect(log.wakeAt).toBeTypeOf('number');
      expect(log.quality).toBe(4);
    });
  });

  it('registra un gasto en pocos pasos y actualiza el saldo', async () => {
    window.location.hash = 'finanzas';
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'Registrar movimiento' }));
    fireEvent.change(await screen.findByLabelText('Monto'), { target: { value: '125.50' } });
    fireEvent.click(await screen.findByRole('radio', { name: /Comida/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar movimiento' }));
    await waitFor(async () => {
      const [tx] = await db.transactions.toArray();
      expect(tx).toMatchObject({ kind: 'expense', amount: 12550, expenseType: 'hormiga' });
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Cuentas' }));
    // Aparece en la cuenta Efectivo (la primera) y en el patrimonio.
    expect((await screen.findAllByText(/-\s?\$125\.50/)).length).toBe(2);
  });
});
