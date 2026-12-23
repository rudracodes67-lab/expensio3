import { Category, DateRange, Expense, ReportPeriod, WeekStartDay } from '../types';
import {
  enumerateDatesInRange,
  formatShortMonth,
  getDaysInMonth,
  getMonthRange,
  getPreviousMonth,
  getTodayKey,
  getWeekRange,
  getYearRange,
  isDateInRange,
  parseDateKey,
} from './dates';
import {
  calculatePercentChange,
  calculateSharePercent,
  formatMoney,
  sumMinor,
} from './money';

export interface SummaryTotals {
  today: number;
  week: number;
  month: number;
  year: number;
  allTime: number;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  totalMinor: number;
  count: number;
  percent: number;
  archived: boolean;
}

export interface TimeSeriesPoint {
  key: string;
  label: string;
  totalMinor: number;
  count: number;
}

export interface MonthlySummary {
  year: number;
  monthIndex: number;
  totalMinor: number;
  transactionCount: number;
  avgDailyMinor: number;
  highestExpense: Expense | null;
  topCategory: CategoryBreakdownItem | null;
  previousTotalMinor: number;
  differenceMinor: number;
  percentChange: number | null;
  dailyTotals: Array<{ dateKey: string; day: number; totalMinor: number; count: number }>;
  categoryBreakdown: CategoryBreakdownItem[];
  expenses: Expense[];
}

export function filterByCurrency(expenses: Expense[], currency: string): Expense[] {
  return expenses.filter((e) => e.currency === currency);
}

export function computeSummaryTotals(
  expenses: Expense[],
  currency: string,
  weekStartDay: WeekStartDay,
  todayKey: string = getTodayKey()
): SummaryTotals {
  const scoped = filterByCurrency(expenses, currency);
  const weekRange = getWeekRange(todayKey, weekStartDay);
  const todayDate = parseDateKey(todayKey);
  const monthRange = getMonthRange(todayDate.getFullYear(), todayDate.getMonth());
  const yearRange = getYearRange(todayDate.getFullYear());

  return {
    today: sumMinor(scoped.filter((e) => e.date === todayKey).map((e) => e.amountMinor)),
    week: sumMinor(scoped.filter((e) => isDateInRange(e.date, weekRange)).map((e) => e.amountMinor)),
    month: sumMinor(scoped.filter((e) => isDateInRange(e.date, monthRange)).map((e) => e.amountMinor)),
    year: sumMinor(scoped.filter((e) => isDateInRange(e.date, yearRange)).map((e) => e.amountMinor)),
    allTime: sumMinor(scoped.map((e) => e.amountMinor)),
  };
}

export function computeCategoryBreakdown(
  expenses: Expense[],
  categories: Category[],
  paletteFallback: string[]
): CategoryBreakdownItem[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const grouped = new Map<string, { totalMinor: number; count: number }>();

  for (const exp of expenses) {
    const prev = grouped.get(exp.categoryId) ?? { totalMinor: 0, count: 0 };
    grouped.set(exp.categoryId, {
      totalMinor: sumMinor([prev.totalMinor, exp.amountMinor]),
      count: prev.count + 1,
    });
  }

  const grandTotal = sumMinor(expenses.map((e) => e.amountMinor));
  const items: CategoryBreakdownItem[] = [];
  let colorIndex = 0;

  for (const [categoryId, stats] of grouped.entries()) {
    const cat = catMap.get(categoryId);
    const color = cat?.color ?? paletteFallback[colorIndex % paletteFallback.length] ?? '#64748B';
    colorIndex++;
    items.push({
      categoryId,
      name: cat?.name ?? 'Removed category',
      color,
      icon: cat?.icon ?? 'Tag',
      totalMinor: stats.totalMinor,
      count: stats.count,
      percent: calculateSharePercent(stats.totalMinor, grandTotal),
      archived: cat ? cat.archived : true,
    });
  }

  return items.sort((a, b) => b.totalMinor - a.totalMinor);
}

export function computeMonthlySummary(
  allExpenses: Expense[],
  categories: Category[],
  currency: string,
  year: number,
  monthIndex: number,
  paletteFallback: string[],
  todayKey: string = getTodayKey()
): MonthlySummary {
  const scoped = filterByCurrency(allExpenses, currency);
  const currentRange = getMonthRange(year, monthIndex);
  const prevRef = getPreviousMonth(year, monthIndex);
  const prevRange = getMonthRange(prevRef.year, prevRef.monthIndex);

  const monthExpenses = scoped
    .filter((e) => isDateInRange(e.date, currentRange))
    .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)));

  const prevExpenses = scoped.filter((e) => isDateInRange(e.date, prevRange));

  const totalMinor = sumMinor(monthExpenses.map((e) => e.amountMinor));
  const previousTotalMinor = sumMinor(prevExpenses.map((e) => e.amountMinor));
  const differenceMinor = totalMinor - previousTotalMinor;
  const percentChange = calculatePercentChange(totalMinor, previousTotalMinor);

  const daysInMonth = getDaysInMonth(year, monthIndex);
  const todayDate = parseDateKey(todayKey);
  const isCurrentMonth =
    todayDate.getFullYear() === year && todayDate.getMonth() === monthIndex;
  const elapsedDays = isCurrentMonth ? Math.max(1, todayDate.getDate()) : daysInMonth;
  const avgDailyMinor = monthExpenses.length > 0 ? Math.round(totalMinor / elapsedDays) : 0;

  let highestExpense: Expense | null = null;
  for (const exp of monthExpenses) {
    if (!highestExpense || exp.amountMinor > highestExpense.amountMinor) {
      highestExpense = exp;
    }
  }

  const categoryBreakdown = computeCategoryBreakdown(monthExpenses, categories, paletteFallback);

  const dailyTotals = enumerateDatesInRange(currentRange).map((dateKey, idx) => {
    const dayItems = monthExpenses.filter((e) => e.date === dateKey);
    return {
      dateKey,
      day: idx + 1,
      totalMinor: sumMinor(dayItems.map((e) => e.amountMinor)),
      count: dayItems.length,
    };
  });

  return {
    year,
    monthIndex,
    totalMinor,
    transactionCount: monthExpenses.length,
    avgDailyMinor,
    highestExpense,
    topCategory: categoryBreakdown[0] ?? null,
    previousTotalMinor,
    differenceMinor,
    percentChange,
    dailyTotals,
    categoryBreakdown,
    expenses: monthExpenses,
  };
}

export function getPeriodRange(
  period: ReportPeriod,
  weekStartDay: WeekStartDay,
  customRange: DateRange,
  todayKey: string = getTodayKey()
): DateRange {
  const dt = parseDateKey(todayKey);
  switch (period) {
    case 'daily':
      return { start: todayKey, end: todayKey };
    case 'weekly':
      return getWeekRange(todayKey, weekStartDay);
    case 'monthly':
      return getMonthRange(dt.getFullYear(), dt.getMonth());
    case 'yearly':
      return getYearRange(dt.getFullYear());
    case 'custom':
    default:
      return customRange;
  }
}

export function computeTimeSeries(
  expenses: Expense[],
  period: ReportPeriod,
  range: DateRange
): TimeSeriesPoint[] {
  if (period === 'yearly') {
    const year = parseDateKey(range.start).getFullYear();
    return Array.from({ length: 12 }, (_, mIdx) => {
      const mRange = getMonthRange(year, mIdx);
      const items = expenses.filter((e) => isDateInRange(e.date, mRange));
      return {
        key: `${year}-${String(mIdx + 1).padStart(2, '0')}`,
        label: formatShortMonth(mIdx),
        totalMinor: sumMinor(items.map((e) => e.amountMinor)),
        count: items.length,
      };
    });
  }

  const dates = enumerateDatesInRange(range);
  if (dates.length > 62) {
    // Aggregate by month for long custom ranges
    const monthBuckets = new Map<string, { totalMinor: number; count: number; label: string }>();
    for (const exp of expenses) {
      if (!isDateInRange(exp.date, range)) continue;
      const key = exp.date.slice(0, 7);
      const dt = parseDateKey(`${key}-01`);
      const prev = monthBuckets.get(key) ?? {
        totalMinor: 0,
        count: 0,
        label: `${formatShortMonth(dt.getMonth())} ${String(dt.getFullYear()).slice(2)}`,
      };
      monthBuckets.set(key, {
        totalMinor: sumMinor([prev.totalMinor, exp.amountMinor]),
        count: prev.count + 1,
        label: prev.label,
      });
    }
    return Array.from(monthBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, v]) => ({ key, ...v }));
  }

  return dates.map((dateKey) => {
    const items = expenses.filter((e) => e.date === dateKey);
    const dt = parseDateKey(dateKey);
    const label =
      dates.length <= 7
        ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dt.getDay()]
        : String(dt.getDate());
    return {
      key: dateKey,
      label,
      totalMinor: sumMinor(items.map((e) => e.amountMinor)),
      count: items.length,
    };
  });
}

export function generateSpendingInsights(
  expenses: Expense[],
  categories: Category[],
  currency: string,
  periodLabel: string
): string[] {
  if (expenses.length === 0) {
    return ['Add expenses in this period to see spending breakdowns and comparisons.'];
  }

  const insights: string[] = [];
  const totalMinor = sumMinor(expenses.map((e) => e.amountMinor));
  const breakdown = computeCategoryBreakdown(expenses, categories, ['#10B981']);

  if (breakdown.length > 0) {
    const top = breakdown[0];
    insights.push(
      `${top.name} is your largest category in ${periodLabel} at ${formatMoney(top.totalMinor, currency)} (${top.percent}% of total spending).`
    );
  }

  const avgTx = Math.round(totalMinor / expenses.length);
  insights.push(
    `Across ${expenses.length} ${expenses.length === 1 ? 'expense' : 'expenses'}, your average transaction is ${formatMoney(avgTx, currency)}.`
  );

  // Highest spending day
  const byDay = new Map<string, number>();
  for (const e of expenses) {
    byDay.set(e.date, sumMinor([byDay.get(e.date) ?? 0, e.amountMinor]));
  }
  let peakDay = '';
  let peakAmt = 0;
  for (const [d, amt] of byDay.entries()) {
    if (amt > peakAmt) {
      peakDay = d;
      peakAmt = amt;
    }
  }
  if (peakDay) {
    insights.push(
      `Highest single-day spend was ${formatMoney(peakAmt, currency)} on ${peakDay}.`
    );
  }

  return insights;
}

/**
 * Escapes CSV fields and guards against spreadsheet formula injection (=, +, -, @).
 */
export function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildExpensesCsv(
  expenses: Expense[],
  categories: Category[]
): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const headers = [
    'Date',
    'Title',
    'Category',
    'Amount',
    'Currency',
    'Payment Method',
    'Description',
    'Notes',
  ];

  const rows = expenses.map((e) => {
    const decimals = e.currency === 'JPY' ? 0 : 2;
    const major = decimals === 0 ? String(e.amountMinor) : (e.amountMinor / 100).toFixed(2);
    return [
      escapeCsvCell(e.date),
      escapeCsvCell(e.title ?? ''),
      escapeCsvCell(catMap.get(e.categoryId) ?? 'Removed category'),
      escapeCsvCell(major),
      escapeCsvCell(e.currency),
      escapeCsvCell(e.paymentMethod ?? ''),
      escapeCsvCell(e.description ?? ''),
      escapeCsvCell(e.notes ?? ''),
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
