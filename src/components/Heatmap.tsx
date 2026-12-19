import type { HeatCell } from '../lib/habits';
import { formatDay } from '../lib/dates';

/** Cuadrícula tipo GitHub: columnas = semanas, filas = días (lunes arriba). */
export function Heatmap({ cells }: { cells: HeatCell[] }) {
  return (
    <div className="heatmap">
      {cells.map((c) => (
        <span
          key={c.date}
          className={`heat l${c.level}${c.future || c.beforeStart ? ' empty' : ''}`}
          title={`${formatDay(c.date)}: ${c.total}`}
        />
      ))}
    </div>
  );
}
