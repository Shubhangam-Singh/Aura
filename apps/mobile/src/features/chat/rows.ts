import { clock, dayName } from '../../lib/format';
import type { Line } from './outbox';

export type Row = { key: string; day: string } | { key: string; line: Line; first: boolean; last: boolean; time: string | null };

const TOGETHER = 5 * 60_000;

/** Messages in a row from one person within five minutes form a group. The time is under the last one only. */
export function chatRows(lines: Line[], now = new Date()): Row[] {
  const rows: Row[] = [];
  let day: string | null = null;
  lines.forEach((line, i) => {
    const at = line.at ?? now.toISOString();
    const itsDay = dayName(at, now);
    if (itsDay !== day) rows.push({ key: `day-${itsDay}-${line.key}`, day: itsDay });
    const joins = (a?: Line, b?: Line) => {
      if (!a || !b || a.mine !== b.mine) return false;
      const [x, y] = [a.at ?? now.toISOString(), b.at ?? now.toISOString()];
      return dayName(x, now) === dayName(y, now) && Date.parse(y) - Date.parse(x) < TOGETHER;
    };
    const last = !joins(line, lines[i + 1]);
    rows.push({ key: line.key, line, first: !joins(lines[i - 1], line), last, time: last && line.at ? clock(line.at) : null });
    day = itsDay;
  });
  return rows;
}
