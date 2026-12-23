import { DateFormatOption, DateRange, WeekStartDay } from '../types';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayKey(): string {
  return toLocalDateKey(new Date());
}

export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDateDisplay(dateKey: string, format: DateFormatOption): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-').map(Number);
  switch (format) {
    case 'DD/MM/YYYY':
      return `${pad2(d)}/${pad2(m)}/${y}`;
    case 'MM/DD/YYYY':
      return `${pad2(m)}/${pad2(d)}/${y}`;
    case 'YYYY-MM-DD':
      return dateKey;
    case 'DD MMM YYYY':
    default:
      return `${pad2(d)} ${MONTH_SHORT[m - 1]} ${y}`;
  }
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return `${MONTH_LONG[monthIndex]} ${year}`;
}

export function formatShortMonth(monthIndex: number): string {
  return MONTH_SHORT[monthIndex];
}

export function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function getMonthRange(year: number, monthIndex: number): DateRange {
  const days = getDaysInMonth(year, monthIndex);
  return {
    start: `${year}-${pad2(monthIndex + 1)}-01`,
    end: `${year}-${pad2(monthIndex + 1)}-${pad2(days)}`,
  };
}

export function getPreviousMonth(year: number, monthIndex: number): { year: number; monthIndex: number } {
  if (monthIndex === 0) {
    return { year: year - 1, monthIndex: 11 };
  }
  return { year, monthIndex: monthIndex - 1 };
}

export function getNextMonth(year: number, monthIndex: number): { year: number; monthIndex: number } {
  if (monthIndex === 11) {
    return { year: year + 1, monthIndex: 0 };
  }
  return { year, monthIndex: monthIndex + 1 };
}

export function getYearRange(year: number): DateRange {
  return {
    start: `${year}-01-01`,
    end: `${year}-12-31`,
  };
}

export function getWeekRange(referenceDateKey: string, weekStartDay: WeekStartDay): DateRange {
  const date = parseDateKey(referenceDateKey);
  const day = date.getDay(); // 0 = Sun, 1 = Mon, ...
  const diff = (day - weekStartDay + 7) % 7;
  const start = new Date(date);
  start.setDate(date.getDate() - diff);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return {
    start: toLocalDateKey(start),
    end: toLocalDateKey(end),
  };
}

export function isDateInRange(dateKey: string, range: DateRange): boolean {
  return dateKey >= range.start && dateKey <= range.end;
}

export interface CalendarCell {
  dateKey: string;
  day: number;
  inCurrentMonth: boolean;
}

/**
 * Generates a full 6-row (or 5-row) calendar grid for the specified month.
 */
export function buildMonthCalendarGrid(
  year: number,
  monthIndex: number,
  weekStartDay: WeekStartDay
): CalendarCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startWeekday = firstOfMonth.getDay();
  const leadingEmpty = (startWeekday - weekStartDay + 7) % 7;
  const daysInMonth = getDaysInMonth(year, monthIndex);
  const totalCells = Math.ceil((leadingEmpty + daysInMonth) / 7) * 7;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const dt = new Date(year, monthIndex, 1 - leadingEmpty + i);
    cells.push({
      dateKey: toLocalDateKey(dt),
      day: dt.getDate(),
      inCurrentMonth: dt.getMonth() === monthIndex && dt.getFullYear() === year,
    });
  }
  return cells;
}

export function getWeekdayLabels(weekStartDay: WeekStartDay): string[] {
  const base = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return weekStartDay === 1 ? [...base.slice(1), base[0]] : base;
}

export function enumerateDatesInRange(range: DateRange): string[] {
  const result: string[] = [];
  if (!isValidDateKey(range.start) || !isValidDateKey(range.end) || range.start > range.end) {
    return result;
  }
  const cursor = parseDateKey(range.start);
  const end = parseDateKey(range.end);
  let safety = 0;
  while (cursor <= end && safety < 400) {
    result.push(toLocalDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
    safety++;
  }
  return result;
}
