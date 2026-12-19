import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { todayKey } from './lib/dates';
import { DEFAULT_TARGET_HOURS } from './lib/sleep';

/** "Hoy" en hora local; se actualiza solo al pasar la medianoche o al volver a la app. */
export function useToday(): string {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const refresh = () => setToday(todayKey());
    const id = window.setInterval(refresh, 60_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  return today;
}

/** Tap = onTap; mantener presionado ~0.5 s = onLongPress. Funciona con dedo y mouse. */
export function useLongPress(onTap: () => void, onLongPress: () => void, ms = 500) {
  const timer = useRef<number | undefined>(undefined);
  const fired = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);

  const clear = () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  };

  return {
    onPointerDown: (e: React.PointerEvent) => {
      fired.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      clear();
      timer.current = window.setTimeout(() => {
        fired.current = true;
        navigator.vibrate?.(15);
        onLongPress();
      }, ms);
    },
    onPointerMove: (e: React.PointerEvent) => {
      // Si el dedo se mueve (scroll), no es tap ni long press.
      if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) {
        clear();
        start.current = null;
      }
    },
    onPointerUp: () => {
      const wasPending = timer.current !== undefined;
      clear();
      if (!fired.current && wasPending && start.current) onTap();
      start.current = null;
    },
    onPointerCancel: () => {
      clear();
      start.current = null;
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
}

/** Meta de horas de sueño (Ajustes). */
export function useSleepTarget(): number {
  return useLiveQuery(async () => ((await db.settings.get('sleepTargetHours'))?.value as number) ?? DEFAULT_TARGET_HOURS, []) ?? DEFAULT_TARGET_HOURS;
}
