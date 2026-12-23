import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Plus,
} from 'lucide-react';
import {
  AppSettings,
  Category,
  ChartPreferences,
  Expense,
} from '../types';
import { buildExpensesCsv, computeMonthlySummary } from '../lib/analytics';
import { downloadBlobFile } from '../lib/chartExport';
import {
  buildMonthCalendarGrid,
  formatDateDisplay,
  formatMonthYear,
  formatShortMonth,
  getNextMonth,
  getPreviousMonth,
  getTodayKey,
  getWeekdayLabels,
  parseDateKey,
} from '../lib/dates';
import { formatMoney, sumMinor } from '../lib/money';
import { CategoryIcon } from './CategoryIcon';

interface MonthlyTrackerViewProps {
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
  chartPreferences: ChartPreferences;
  onAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onViewExpense: (expense: Expense) => void;
}

export const MonthlyTrackerView: React.FC<MonthlyTrackerViewProps> = ({
  expenses,
  categories,
  settings,
  chartPreferences,
  onAddExpense,
  onEditExpense,
  onViewExpense,
}) => {
  const todayKey = getTodayKey();
  const todayDt = parseDateKey(todayKey);

  const [year, setYear] = useState(todayDt.getFullYear());
  const [monthIndex, setMonthIndex] = useState(todayDt.getMonth());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const summary = useMemo(
    () =>
      computeMonthlySummary(
        expenses,
        categories,
        settings.currency,
        year,
        monthIndex,
        chartPreferences.colors,
        todayKey
      ),
    [expenses, categories, settings.currency, year, monthIndex, chartPreferences.colors, todayKey]
  );

  const calendarCells = useMemo(
    () => buildMonthCalendarGrid(year, monthIndex, settings.weekStartDay),
    [year, monthIndex, settings.weekStartDay]
  );

  const dailyTotalsMap = useMemo(() => {
    const map = new Map<string, { totalMinor: number; count: number }>();
    for (const d of summary.dailyTotals) {
      map.set(d.dateKey, { totalMinor: d.totalMinor, count: d.count });
    }
    return map;
  }, [summary.dailyTotals]);

  const maxDayMinor = useMemo(
    () => Math.max(0, ...summary.dailyTotals.map((d) => d.totalMinor)),
    [summary.dailyTotals]
  );

  const yearsAvailable = useMemo(() => {
    const set = new Set<number>([todayDt.getFullYear() - 1, todayDt.getFullYear(), todayDt.getFullYear() + 1]);
    for (const e of expenses) {
      set.add(parseDateKey(e.date).getFullYear());
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [expenses, todayDt]);

  const handlePrevMonth = () => {
    const p = getPreviousMonth(year, monthIndex);
    setYear(p.year);
    setMonthIndex(p.monthIndex);
    setSelectedDate(null);
  };

  const handleNextMonth = () => {
    const n = getNextMonth(year, monthIndex);
    setYear(n.year);
    setMonthIndex(n.monthIndex);
    setSelectedDate(null);
  };

  const visibleTransactions = selectedDate
    ? summary.expenses.filter((e) => e.date === selectedDate)
    : summary.expenses;

  const visibleTotal = sumMinor(visibleTransactions.map((e) => e.amountMinor));

  const exportMonthlyCsv = () => {
    const csv = buildExpensesCsv(summary.expenses, categories);
    const fname = `expensio-${year}-${String(monthIndex + 1).padStart(2, '0')}.csv`;
    downloadBlobFile(csv, fname, 'text/csv;charset=utf-8');
  };

  const prevRef = getPreviousMonth(year, monthIndex);

  return (
    <div className="space-y-6 pb-8">
      {/* Header + Month/Year Nav */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E293B] dark:text-white">
            Monthly Tracker
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Compare months, inspect daily calendar totals, and review category spending.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Previous month"
            >
              <ChevronLeft size={18} />
            </button>
            <select
              value={monthIndex}
              onChange={(e) => {
                setMonthIndex(Number(e.target.value));
                setSelectedDate(null);
              }}
              aria-label="Select month"
              className="bg-transparent text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-white px-2 py-1 focus:outline-none"
            >
              {Array.from({ length: 12 }, (_, m) => (
                <option key={m} value={m} className="dark:bg-slate-900">
                  {formatShortMonth(m)}
                </option>
              ))}
            </select>
            <select
              value={year}
              onChange={(e) => {
                setYear(Number(e.target.value));
                setSelectedDate(null);
              }}
              aria-label="Select year"
              className="bg-transparent text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-white px-2 py-1 tabular-nums focus:outline-none"
            >
              {yearsAvailable.map((y) => (
                <option key={y} value={y} className="dark:bg-slate-900">
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleNextMonth}
              className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Next month"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {summary.expenses.length > 0 && (
            <button
              type="button"
              onClick={exportMonthlyCsv}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-[#1E293B] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
            >
              <Download size={15} />
              CSV
            </button>
          )}
        </div>
      </div>

      {/* 6 Monthly Summary Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-[#0F172A] dark:bg-emerald-950/50 border border-[#0F172A] dark:border-emerald-800 p-4 text-white">
          <div className="text-xs text-emerald-300">Total Spending</div>
          <div className="mt-1.5 text-lg font-bold tabular-nums">
            {formatMoney(summary.totalMinor, settings.currency)}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Transactions</div>
          <div className="mt-1.5 text-lg font-bold text-[#1E293B] dark:text-white tabular-nums">
            {summary.transactionCount}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Average Daily</div>
          <div className="mt-1.5 text-lg font-bold text-[#1E293B] dark:text-white tabular-nums">
            {formatMoney(summary.avgDailyMinor, settings.currency)}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Highest Expense</div>
          <div className="mt-1.5 text-lg font-bold text-[#1E293B] dark:text-white tabular-nums">
            {summary.highestExpense
              ? formatMoney(summary.highestExpense.amountMinor, settings.currency)
              : '—'}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Top Category</div>
          <div className="mt-1.5 text-base font-bold text-[#1E293B] dark:text-white truncate">
            {summary.topCategory ? summary.topCategory.name : '—'}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            vs {formatShortMonth(prevRef.monthIndex)} {prevRef.year}
          </div>
          <div className="mt-1.5 text-base font-bold tabular-nums flex items-center gap-1">
            {summary.percentChange === null ? (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                No prior spend
              </span>
            ) : summary.percentChange > 0 ? (
              <span className="text-[#EF4444] flex items-center">
                <ArrowUpRight size={15} />+{summary.percentChange}%
              </span>
            ) : summary.percentChange < 0 ? (
              <span className="text-[#10B981] flex items-center">
                <ArrowDownRight size={15} />
                {summary.percentChange}%
              </span>
            ) : (
              <span className="text-slate-500 dark:text-slate-400">0%</span>
            )}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {summary.differenceMinor === 0
              ? 'No difference'
              : formatMoney(summary.differenceMinor, settings.currency, { showSign: true })}
          </div>
        </div>
      </section>

      {/* Calendar + Category Totals */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Interactive Expense Calendar */}
        <section className="xl:col-span-2 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
                {formatMonthYear(year, monthIndex)} Calendar
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tap any highlighted date to inspect that day&apos;s expenses.
              </p>
            </div>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="text-xs font-medium text-[#10B981] hover:underline whitespace-nowrap"
              >
                Show full month
              </button>
            )}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {getWeekdayLabels(settings.weekStartDay).map((lbl) => (
              <div key={lbl} className="py-1">
                {lbl}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell) => {
              const stat = dailyTotalsMap.get(cell.dateKey);
              const hasSpend = Boolean(stat && stat.totalMinor > 0);
              const isSelected = selectedDate === cell.dateKey;
              const isToday = cell.dateKey === todayKey;
              const intensity =
                hasSpend && maxDayMinor > 0 ? stat!.totalMinor / maxDayMinor : 0;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  disabled={!cell.inCurrentMonth}
                  onClick={() =>
                    setSelectedDate((prev) =>
                      prev === cell.dateKey ? null : cell.dateKey
                    )
                  }
                  className={`min-h-[54px] sm:min-h-[68px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                    !cell.inCurrentMonth
                      ? 'opacity-25 border-transparent cursor-default'
                      : isSelected
                      ? 'border-[#10B981] ring-2 ring-[#10B981]/30 bg-emerald-50 dark:bg-emerald-950/50'
                      : hasSpend
                      ? intensity > 0.65
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-100/80 dark:bg-emerald-950/45'
                        : 'border-emerald-200/80 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/25'
                      : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                  aria-label={`${cell.dateKey}${hasSpend ? `: ${formatMoney(stat!.totalMinor, settings.currency)}` : ''}`}
                >
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      isToday
                        ? 'inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#0F172A] dark:bg-[#10B981] text-white text-[11px]'
                        : 'text-[#1E293B] dark:text-slate-200'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {hasSpend && (
                    <span className="text-[10px] sm:text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 tabular-nums truncate w-full">
                      {formatMoney(stat!.totalMinor, settings.currency, { compact: true })}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Monthly Category Totals */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
            Category Totals
          </h2>

          {summary.categoryBreakdown.length === 0 ? (
            <div className="py-8 text-center space-y-1">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                No spending in {formatShortMonth(monthIndex)}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Totals will update automatically when expenses are recorded for this month.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {summary.categoryBreakdown.map((cat) => (
                <div key={cat.categoryId} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="h-8 w-8 rounded-lg flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: cat.color }}
                      >
                        <CategoryIcon name={cat.icon} size={15} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#1E293B] dark:text-white truncate">
                          {cat.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {cat.count} {cat.count === 1 ? 'tx' : 'txs'} · {cat.percent}%
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#1E293B] dark:text-white tabular-nums shrink-0">
                      {formatMoney(cat.totalMinor, settings.currency)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(4, cat.percent))}%`,
                        backgroundColor: cat.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Transaction list for month or selected day */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
              {selectedDate
                ? `Expenses on ${formatDateDisplay(selectedDate, settings.dateFormat)}`
                : `${formatMonthYear(year, monthIndex)} Expenses`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {visibleTransactions.length} {visibleTransactions.length === 1 ? 'transaction' : 'transactions'} ·{' '}
              {formatMoney(visibleTotal, settings.currency)}
            </p>
          </div>
          <button
            type="button"
            onClick={onAddExpense}
            className="min-h-[38px] px-3.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus size={14} />
            Add Expense
          </button>
        </div>

        {visibleTransactions.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No expenses found for this selection.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleTransactions.map((exp) => {
              const cat = catMap.get(exp.categoryId);
              return (
                <div key={exp.id} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onViewExpense(exp)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left group"
                  >
                    <div
                      className="h-9 w-9 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: cat?.color ?? '#64748B' }}
                    >
                      <CategoryIcon name={cat?.icon ?? 'Tag'} size={16} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#1E293B] dark:text-white truncate group-hover:text-[#10B981]">
                        {exp.title || cat?.name || 'Expense'}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {cat?.name ?? 'Removed category'} · {formatDateDisplay(exp.date, settings.dateFormat)}
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold text-[#1E293B] dark:text-white tabular-nums">
                      {formatMoney(exp.amountMinor, exp.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditExpense(exp)}
                      className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-[#10B981] hover:bg-slate-100 dark:hover:bg-slate-800"
                      aria-label={`Edit ${exp.title || cat?.name || 'expense'}`}
                    >
                      <Pencil size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
