import React, { useMemo, useState } from 'react';
import { Download, Lightbulb } from 'lucide-react';
import {
  AppSettings,
  Category,
  CHART_CATALOG,
  ChartPreferences,
  ChartType,
  DateRange,
  Expense,
  ReportPeriod,
} from '../types';
import {
  buildExpensesCsv,
  computeCategoryBreakdown,
  computeTimeSeries,
  filterByCurrency,
  generateSpendingInsights,
  getPeriodRange,
} from '../lib/analytics';
import { downloadBlobFile } from '../lib/chartExport';
import { formatDateDisplay, getTodayKey, isDateInRange } from '../lib/dates';
import { formatMoney, sumMinor } from '../lib/money';
import { ChartRenderer } from './ChartRenderer';
import { CategoryIcon } from './CategoryIcon';

interface ReportsViewProps {
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
  chartPreferences: ChartPreferences;
  isDark: boolean;
  onAddExpense: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  expenses,
  categories,
  settings,
  chartPreferences,
  isDark,
  onAddExpense,
}) => {
  const todayKey = getTodayKey();
  const [period, setPeriod] = useState<ReportPeriod>(chartPreferences.defaultPeriod);
  const [customRange, setCustomRange] = useState<DateRange>({
    start: todayKey.slice(0, 8) + '01',
    end: todayKey,
  });
  const [selectedCatIds, setSelectedCatIds] = useState<string[]>([]);
  // Temporary chart switcher — does NOT alter saved default in Settings
  const [tempChartType, setTempChartType] = useState<ChartType>(chartPreferences.reportsChart);

  const range = useMemo(
    () => getPeriodRange(period, settings.weekStartDay, customRange, todayKey),
    [period, settings.weekStartDay, customRange, todayKey]
  );

  const scopedExpenses = useMemo(
    () =>
      filterByCurrency(expenses, settings.currency).filter((e) => {
        if (!isDateInRange(e.date, range)) return false;
        if (selectedCatIds.length > 0 && !selectedCatIds.includes(e.categoryId)) return false;
        return true;
      }),
    [expenses, settings.currency, range, selectedCatIds]
  );

  const totalMinor = useMemo(
    () => sumMinor(scopedExpenses.map((e) => e.amountMinor)),
    [scopedExpenses]
  );

  const highestExpense = useMemo(() => {
    let max: Expense | null = null;
    for (const e of scopedExpenses) {
      if (!max || e.amountMinor > max.amountMinor) max = e;
    }
    return max;
  }, [scopedExpenses]);

  const avgTxMinor =
    scopedExpenses.length > 0 ? Math.round(totalMinor / scopedExpenses.length) : 0;

  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(scopedExpenses, categories, chartPreferences.colors),
    [scopedExpenses, categories, chartPreferences.colors]
  );

  const timeSeries = useMemo(
    () => computeTimeSeries(scopedExpenses, period, range),
    [scopedExpenses, period, range]
  );

  const periodLabelMap: Record<ReportPeriod, string> = {
    daily: 'today',
    weekly: 'this week',
    monthly: 'this month',
    yearly: 'this year',
    custom: `${formatDateDisplay(range.start, settings.dateFormat)} – ${formatDateDisplay(range.end, settings.dateFormat)}`,
  };

  const insights = useMemo(
    () =>
      generateSpendingInsights(
        scopedExpenses,
        categories,
        settings.currency,
        periodLabelMap[period]
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scopedExpenses, categories, settings.currency, period, range]
  );

  const enabledCatalog = CHART_CATALOG.filter((c) =>
    chartPreferences.enabledCharts.includes(c.type)
  );

  const effectiveChartType = chartPreferences.enabledCharts.includes(tempChartType)
    ? tempChartType
    : chartPreferences.enabledCharts[0] ?? 'bar';

  const toggleCategory = (catId: string) => {
    setSelectedCatIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const handleExportCsv = () => {
    const csv = buildExpensesCsv(scopedExpenses, categories);
    downloadBlobFile(csv, `expensio-report-${period}.csv`, 'text/csv;charset=utf-8');
  };

  const activeChartMeta = CHART_CATALOG.find((c) => c.type === effectiveChartType);

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E293B] dark:text-white">
            Reports &amp; Analytics
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Explore seven chart types across any period or combination of categories.
          </p>
        </div>

        {scopedExpenses.length > 0 && (
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-[#1E293B] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Download size={15} />
            Export Filtered CSV
          </button>
        )}
      </div>

      {/* Filters */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'daily', label: 'Daily' },
                { id: 'weekly', label: 'Weekly' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'yearly', label: 'Yearly' },
                { id: 'custom', label: 'Custom' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  period === p.id
                    ? 'bg-white dark:bg-slate-900 text-[#1E293B] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {range.start === range.end
              ? formatDateDisplay(range.start, settings.dateFormat)
              : `${formatDateDisplay(range.start, settings.dateFormat)} – ${formatDateDisplay(range.end, settings.dateFormat)}`}
          </span>
        </div>

        {period === 'custom' && (
          <div className="grid grid-cols-2 gap-3 max-w-md">
            <div className="space-y-1">
              <label htmlFor="rep-start" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                From
              </label>
              <input
                id="rep-start"
                type="date"
                value={customRange.start}
                onChange={(e) => setCustomRange((r) => ({ ...r, start: e.target.value }))}
                className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#1E293B] dark:text-white tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="rep-end" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                To
              </label>
              <input
                id="rep-end"
                type="date"
                value={customRange.end}
                onChange={(e) => setCustomRange((r) => ({ ...r, end: e.target.value }))}
                className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#1E293B] dark:text-white tabular-nums"
              />
            </div>
          </div>
        )}

        {/* Category Filter */}
        {categories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCatIds([])}
              className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium border transition-colors ${
                selectedCatIds.length === 0
                  ? 'border-[#10B981] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => {
              const active = selectedCatIds.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => toggleCategory(cat.id)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors ${
                    active
                      ? 'border-[#10B981] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  {cat.name}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Period Total</div>
          <div className="mt-1.5 text-lg sm:text-xl font-bold text-[#1E293B] dark:text-white tabular-nums">
            {formatMoney(totalMinor, settings.currency)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Transactions</div>
          <div className="mt-1.5 text-lg sm:text-xl font-bold text-[#1E293B] dark:text-white tabular-nums">
            {scopedExpenses.length}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Average Expense</div>
          <div className="mt-1.5 text-lg sm:text-xl font-bold text-[#1E293B] dark:text-white tabular-nums">
            {formatMoney(avgTxMinor, settings.currency)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Highest Expense</div>
          <div className="mt-1.5 text-lg sm:text-xl font-bold text-[#1E293B] dark:text-white tabular-nums">
            {highestExpense
              ? formatMoney(highestExpense.amountMinor, settings.currency)
              : '—'}
          </div>
        </div>
      </section>

      {/* Main Chart Card with Temporary Chart Switcher */}
      <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
              {activeChartMeta?.label ?? 'Spending Chart'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeChartMeta?.purpose} · Switch temporarily below (saved default stays unchanged in Settings)
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {enabledCatalog.map((meta) => (
              <button
                key={meta.type}
                type="button"
                onClick={() => setTempChartType(meta.type)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border whitespace-nowrap transition-colors ${
                  effectiveChartType === meta.type
                    ? 'bg-[#10B981] border-[#10B981] text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {meta.label.replace(' Chart', '')}
              </button>
            ))}
          </div>
        </div>

        <ChartRenderer
          chartType={effectiveChartType}
          categoryData={categoryBreakdown}
          timeSeriesData={timeSeries}
          expenses={scopedExpenses}
          dateRange={range}
          currency={settings.currency}
          preferences={chartPreferences}
          weekStartDay={settings.weekStartDay}
          isDark={isDark}
          title={`${activeChartMeta?.label ?? 'Spending Report'} (${period})`}
          height={340}
          showExport
          emptyActionLabel="Add Expense"
          onEmptyAction={onAddExpense}
        />
      </section>

      {/* Insights + Category Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Lightbulb size={18} className="text-[#F59E0B]" />
            <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
              Spending Summary Notes
            </h2>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {insights.map((line, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] mt-2 shrink-0" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
            Category Breakdown
          </h2>

          {categoryBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              No category totals for this selection.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2 text-left font-medium">Category</th>
                    <th className="py-2 text-right font-medium">Count</th>
                    <th className="py-2 text-right font-medium">Share</th>
                    <th className="py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {categoryBreakdown.map((cat) => (
                    <tr key={cat.categoryId}>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-7 w-7 rounded-lg flex items-center justify-center text-white shrink-0"
                            style={{ backgroundColor: cat.color }}
                          >
                            <CategoryIcon name={cat.icon} size={14} />
                          </span>
                          <span className="font-medium text-[#1E293B] dark:text-white">
                            {cat.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 text-right text-slate-600 dark:text-slate-300 tabular-nums">
                        {cat.count}
                      </td>
                      <td className="py-2.5 text-right text-slate-600 dark:text-slate-300 tabular-nums">
                        {cat.percent}%
                      </td>
                      <td className="py-2.5 text-right font-semibold text-[#1E293B] dark:text-white tabular-nums">
                        {formatMoney(cat.totalMinor, settings.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
