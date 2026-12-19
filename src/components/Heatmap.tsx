import type { HeatCell } from '../lib/habits';
import { formatDay } from '../lib/dates';

/** Cuadrícula tipo GitHub: columnas = semanas, filas = días (lunes arriba). */
export function Heatmap({ cells, color }: { cells: HeatCell[]; color: string }) {
  return (
    <div className="heatmap" style={{ '--habit': color } as React.CSSProperties}>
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
