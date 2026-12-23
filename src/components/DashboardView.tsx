import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  Download,
  Lock,
  Moon,
  Pencil,
  Plus,
  Sun,
} from 'lucide-react';
import {
  AppSettings,
  Category,
  CHART_CATALOG,
  ChartPreferences,
  DateRange,
  Expense,
  NavTab,
  ReportPeriod,
  UserProfile,
} from '../types';
import {
  computeCategoryBreakdown,
  computeMonthlySummary,
  computeSummaryTotals,
  computeTimeSeries,
  filterByCurrency,
  getPeriodRange,
} from '../lib/analytics';
import { formatDateDisplay, getTodayKey, isDateInRange, parseDateKey } from '../lib/dates';
import { formatMoney } from '../lib/money';
import { Logo } from './Logo';
import { CategoryIcon } from './CategoryIcon';
import { ChartRenderer } from './ChartRenderer';

interface DashboardViewProps {
  profile: UserProfile | null;
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
  chartPreferences: ChartPreferences;
  isDark: boolean;
  isInstalled: boolean;
  onToggleTheme: () => void;
  onLockNow: () => void;
  onOpenInstall: () => void;
  onAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onViewExpense: (expense: Expense) => void;
  onNavigate: (tab: NavTab) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  expenses,
  categories,
  settings,
  chartPreferences,
  isDark,
  isInstalled,
  onToggleTheme,
  onLockNow,
  onOpenInstall,
  onAddExpense,
  onEditExpense,
  onViewExpense,
  onNavigate,
}) => {
  const todayKey = getTodayKey();
  const todayDate = parseDateKey(todayKey);

  const [chartPeriod, setChartPeriod] = useState<ReportPeriod>('monthly');
  const [customRange, setCustomRange] = useState<DateRange>({
    start: todayKey.slice(0, 8) + '01',
    end: todayKey,
  });
  const [selectedCatIds, setSelectedCatIds] = useState<string[]>([]);

  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const scopedExpenses = useMemo(
    () => filterByCurrency(expenses, settings.currency),
    [expenses, settings.currency]
  );

  const summary = useMemo(
    () => computeSummaryTotals(expenses, settings.currency, settings.weekStartDay, todayKey),
    [expenses, settings.currency, settings.weekStartDay, todayKey]
  );

  const monthlyOverview = useMemo(
    () =>
      computeMonthlySummary(
        expenses,
        categories,
        settings.currency,
        todayDate.getFullYear(),
        todayDate.getMonth(),
        chartPreferences.colors,
        todayKey
      ),
    [expenses, categories, settings.currency, todayDate, chartPreferences.colors, todayKey]
  );

  const activeRange = useMemo(
    () => getPeriodRange(chartPeriod, settings.weekStartDay, customRange, todayKey),
    [chartPeriod, settings.weekStartDay, customRange, todayKey]
  );

  const chartExpenses = useMemo(() => {
    return scopedExpenses.filter((e) => {
      if (!isDateInRange(e.date, activeRange)) return false;
      if (selectedCatIds.length > 0 && !selectedCatIds.includes(e.categoryId)) return false;
      return true;
    });
  }, [scopedExpenses, activeRange, selectedCatIds]);

  const chartCategoryBreakdown = useMemo(
    () => computeCategoryBreakdown(chartExpenses, categories, chartPreferences.colors),
    [chartExpenses, categories, chartPreferences.colors]
  );

  const chartTimeSeries = useMemo(
    () => computeTimeSeries(chartExpenses, chartPeriod, activeRange),
    [chartExpenses, chartPeriod, activeRange]
  );

  const recentExpenses = scopedExpenses.slice(0, 5);
  const topThreeCategories = monthlyOverview.categoryBreakdown.slice(0, 3);

  const toggleCategoryFilter = (catId: string) => {
    setSelectedCatIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const formattedGreetingDate = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(todayDate);

  const trimmedName = profile?.fullName?.trim();
  const greeting = trimmedName ? `Welcome back, ${trimmedName}!` : 'Welcome back!';

  const activeChartMeta = CHART_CATALOG.find(
    (c) => c.type === chartPreferences.dashboardChart
  );

  const kpiCards = [
    { label: "Today's Expenses", value: summary.today },
    { label: "This Week's Expenses", value: summary.week },
    { label: "This Month's Expenses", value: summary.month, emphasis: true },
    { label: "This Year's Expenses", value: summary.year },
    { label: 'All-Time Expenses', value: summary.allTime },
  ];

  const userCategories = categories.filter((c) => !c.archived);

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <Logo size={40} className="shrink-0 lg:hidden mt-0.5 sm:mt-0" />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#10B981] lg:hidden mb-0.5">
              Expensio
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E293B] dark:text-white leading-tight">
              {greeting}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {formattedGreetingDate}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {!isInstalled && (
            <button
              type="button"
              onClick={onOpenInstall}
              className="min-h-[42px] px-4 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Download size={16} />
              Install App
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Light mode' : 'Dark mode'}
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            type="button"
            onClick={onLockNow}
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            aria-label="Lock App"
          >
            <Lock size={15} />
            <span className="hidden sm:inline">Lock App</span>
          </button>
        </div>
      </header>

      {/* 5 Summary Cards */}
      <section aria-label="Expense summaries" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className={`rounded-2xl p-4 sm:p-5 border transition-colors ${
              card.emphasis
                ? 'col-span-2 md:col-span-1 bg-[#0F172A] dark:bg-emerald-950/50 border-[#0F172A] dark:border-emerald-800 text-white'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
            }`}
          >
            <div
              className={`text-xs font-medium ${
                card.emphasis ? 'text-emerald-300' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {card.label}
            </div>
            <div
              className={`mt-2 text-lg sm:text-2xl font-bold tabular-nums tracking-tight truncate ${
                card.emphasis ? 'text-white' : 'text-[#1E293B] dark:text-white'
              }`}
            >
              {formatMoney(card.value, settings.currency)}
            </div>
          </div>
        ))}
      </section>

      {/* Main Content Split: Chart + Monthly Overview */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 xl:items-stretch">
        {/* Interactive Spending Chart */}
        <section className="xl:col-span-2 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
                Spending Overview
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {activeChartMeta?.label ?? 'Chart'} ·{' '}
                {activeRange.start === activeRange.end
                  ? formatDateDisplay(activeRange.start, settings.dateFormat)
                  : `${formatDateDisplay(activeRange.start, settings.dateFormat)} – ${formatDateDisplay(activeRange.end, settings.dateFormat)}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="text-xs font-medium text-[#10B981] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Change chart style
            </button>
          </div>

          {/* Period segmented control */}
          <div className="grid grid-cols-5 sm:inline-flex items-center gap-0.5 sm:gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 w-full sm:w-fit">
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
                onClick={() => setChartPeriod(p.id)}
                className={`px-1.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium whitespace-nowrap transition-colors text-center ${
                  chartPeriod === p.id
                    ? 'bg-white dark:bg-slate-900 text-[#1E293B] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#1E293B] dark:hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {chartPeriod === 'custom' && (
            <div className="grid grid-cols-2 gap-3 max-w-md">
              <div className="space-y-1">
                <label htmlFor="dash-start" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  From
                </label>
                <input
                  id="dash-start"
                  type="date"
                  value={customRange.start}
                  onChange={(e) => setCustomRange((r) => ({ ...r, start: e.target.value }))}
                  className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#1E293B] dark:text-white tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="dash-end" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  To
                </label>
                <input
                  id="dash-end"
                  type="date"
                  value={customRange.end}
                  onChange={(e) => setCustomRange((r) => ({ ...r, end: e.target.value }))}
                  className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#1E293B] dark:text-white tabular-nums"
                />
              </div>
            </div>
          )}

          {/* Category filter buttons */}
          {userCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCatIds([])}
                className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium border transition-colors ${
                  selectedCatIds.length === 0
                    ? 'border-[#10B981] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                }`}
              >
                All Categories
              </button>
              {userCategories.map((cat) => {
                const active = selectedCatIds.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategoryFilter(cat.id)}
                    className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors ${
                      active
                        ? 'border-[#10B981] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-slate-300'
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

          <ChartRenderer
            chartType={chartPreferences.dashboardChart}
            categoryData={chartCategoryBreakdown}
            timeSeriesData={chartTimeSeries}
            expenses={chartExpenses}
            dateRange={activeRange}
            currency={settings.currency}
            preferences={chartPreferences}
            weekStartDay={settings.weekStartDay}
            isDark={isDark}
            title="Spending Overview"
            height={290}
            emptyActionLabel="Add Expense"
            onEmptyAction={onAddExpense}
          />
        </section>

        {/* Monthly Expense Overview */}
        <section className="h-full flex flex-col rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
              Monthly Overview
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('tracker')}
              className="text-xs font-medium text-[#10B981] hover:underline flex items-center gap-0.5"
            >
              Details
              <ChevronRight size={14} />
            </button>
          </div>

          <dl className="flex-1 flex flex-col justify-between divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-3 flex items-center justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Monthly Total</dt>
              <dd className="font-bold text-[#1E293B] dark:text-white tabular-nums">
                {formatMoney(monthlyOverview.totalMinor, settings.currency)}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Transactions</dt>
              <dd className="font-semibold text-[#1E293B] dark:text-white tabular-nums">
                {monthlyOverview.transactionCount}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Highest Expense</dt>
              <dd className="font-semibold text-[#1E293B] dark:text-white tabular-nums">
                {monthlyOverview.highestExpense
                  ? formatMoney(monthlyOverview.highestExpense.amountMinor, settings.currency)
                  : '—'}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Top Category</dt>
              <dd className="font-semibold text-[#1E293B] dark:text-white truncate max-w-[160px]">
                {monthlyOverview.topCategory ? monthlyOverview.topCategory.name : '—'}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Previous Month</dt>
              <dd className="font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                {formatMoney(monthlyOverview.previousTotalMinor, settings.currency)}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Monthly Change</dt>
              <dd className="font-semibold tabular-nums flex items-center gap-1">
                {monthlyOverview.percentChange === null ? (
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    No prior data
                  </span>
                ) : monthlyOverview.percentChange > 0 ? (
                  <span className="text-[#EF4444] flex items-center gap-0.5">
                    <ArrowUpRight size={15} />
                    +{monthlyOverview.percentChange}%
                  </span>
                ) : monthlyOverview.percentChange < 0 ? (
                  <span className="text-[#10B981] flex items-center gap-0.5">
                    <ArrowDownRight size={15} />
                    {monthlyOverview.percentChange}%
                  </span>
                ) : (
                  <span className="text-slate-500 dark:text-slate-400">0%</span>
                )}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Bottom Split: Top 3 Categories + Recent 5 Expenses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Top Spending Categories */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
              Top Spending Categories
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              This month
            </span>
          </div>

          {topThreeCategories.length === 0 ? (
            <div className="py-8 text-center space-y-1">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                No category spending yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Your top three categories for this month will appear automatically after you log expenses.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {topThreeCategories.map((cat) => (
                <div key={cat.categoryId} className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="h-9 w-9 rounded-xl flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: cat.color }}
                      >
                        <CategoryIcon name={cat.icon} size={17} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#1E293B] dark:text-white truncate">
                          {cat.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {cat.count} {cat.count === 1 ? 'expense' : 'expenses'} · {cat.percent}%
                        </div>
                      </div>
                    </div>
                    <div className="text-sm font-bold text-[#1E293B] dark:text-white tabular-nums shrink-0">
                      {formatMoney(cat.totalMinor, settings.currency)}
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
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

        {/* Recent Expenses */}
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
              Recent Expenses
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="text-xs font-medium text-[#10B981] hover:underline flex items-center gap-0.5"
            >
              View All
              <ChevronRight size={14} />
            </button>
          </div>

          {recentExpenses.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  No expenses recorded yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add your first expense to start tracking daily, weekly, and monthly totals.
                </p>
              </div>
              <button
                type="button"
                onClick={onAddExpense}
                className="min-h-[40px] px-4 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus size={15} />
                Add First Expense
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentExpenses.map((exp) => {
                const cat = catMap.get(exp.categoryId);
                return (
                  <div
                    key={exp.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => onViewExpense(exp)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left group"
                    >
                      <div
                        className="h-10 w-10 rounded-xl flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: cat?.color ?? '#64748B' }}
                      >
                        <CategoryIcon name={cat?.icon ?? 'Tag'} size={17} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#1E293B] dark:text-white truncate group-hover:text-[#10B981] transition-colors">
                          {exp.title || cat?.name || 'Expense'}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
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
                        className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-[#10B981] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        aria-label={`Edit expense ${exp.title || cat?.name || ''}`}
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
    </div>
  );
};
