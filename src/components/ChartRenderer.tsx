import React, { useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Download } from 'lucide-react';
import {
  ChartPreferences,
  ChartType,
  DateRange,
  Expense,
  WeekStartDay,
} from '../types';
import { CategoryBreakdownItem, TimeSeriesPoint } from '../lib/analytics';
import { formatMoney, minorToMajor, sumMinor } from '../lib/money';
import { enumerateDatesInRange, getWeekdayLabels, parseDateKey } from '../lib/dates';
import { exportChartElementToPng } from '../lib/chartExport';

interface ChartRendererProps {
  chartType: ChartType;
  categoryData: CategoryBreakdownItem[];
  timeSeriesData: TimeSeriesPoint[];
  expenses: Expense[];
  dateRange: DateRange;
  currency: string;
  preferences: ChartPreferences;
  weekStartDay: WeekStartDay;
  isDark: boolean;
  title: string;
  height?: number;
  showExport?: boolean;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

export const ChartRenderer: React.FC<ChartRendererProps> = ({
  chartType,
  categoryData,
  timeSeriesData,
  expenses,
  dateRange,
  currency,
  preferences,
  weekStartDay,
  isDark,
  title,
  height = 300,
  showExport = false,
  emptyActionLabel,
  onEmptyAction,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [hoveredDay, setHoveredDay] = useState<{ dateKey: string; totalMinor: number; count: number } | null>(null);

  const totalMinor = useMemo(
    () => sumMinor(expenses.map((e) => e.amountMinor)),
    [expenses]
  );

  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';
  const tooltipStyle: React.CSSProperties = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    border: `1px solid ${isDark ? '#334155' : '#E2E8F0'}`,
    borderRadius: '12px',
    fontSize: '12px',
    color: isDark ? '#F1F5F9' : '#1E293B',
    boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
  };

  const pieRows = useMemo(
    () =>
      categoryData.map((item, idx) => ({
        name: item.name,
        value: minorToMajor(item.totalMinor, currency),
        amountMinor: item.totalMinor,
        percent: item.percent,
        color:
          item.color ||
          preferences.colors[idx % preferences.colors.length] ||
          '#10B981',
      })),
    [categoryData, currency, preferences.colors]
  );

  const tsRows = useMemo(
    () =>
      timeSeriesData.map((pt) => ({
        label: pt.label,
        key: pt.key,
        value: minorToMajor(pt.totalMinor, currency),
        amountMinor: pt.totalMinor,
        count: pt.count,
      })),
    [timeSeriesData, currency]
  );

  const heatmapData = useMemo(() => {
    const dates = enumerateDatesInRange(dateRange);
    const byDay = new Map<string, { totalMinor: number; count: number }>();
    for (const e of expenses) {
      const prev = byDay.get(e.date) ?? { totalMinor: 0, count: 0 };
      byDay.set(e.date, {
        totalMinor: sumMinor([prev.totalMinor, e.amountMinor]),
        count: prev.count + 1,
      });
    }
    let maxMinor = 0;
    for (const v of byDay.values()) {
      if (v.totalMinor > maxMinor) maxMinor = v.totalMinor;
    }

    const displayDates = dates.slice(-84); // Keep mobile grid crisp & scannable (up to 12 weeks)
    const firstDt = displayDates.length > 0 ? parseDateKey(displayDates[0]) : null;
    const padCount = firstDt ? (firstDt.getDay() - weekStartDay + 7) % 7 : 0;

    return {
      maxMinor,
      padCount,
      days: displayDates.map((d) => ({
        dateKey: d,
        day: parseDateKey(d).getDate(),
        totalMinor: byDay.get(d)?.totalMinor ?? 0,
        count: byDay.get(d)?.count ?? 0,
      })),
    };
  }, [dateRange, expenses, weekStartDay]);

  const handleExportPng = async () => {
    if (!containerRef.current || exporting) return;
    setExporting(true);
    try {
      const safeName = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      await exportChartElementToPng(
        containerRef.current,
        `${title} — ${formatMoney(totalMinor, currency)}`,
        `expensio-${safeName}.png`,
        isDark
      );
    } finally {
      setExporting(false);
    }
  };

  if (expenses.length === 0) {
    return (
      <div
        className="flex flex-col items-center justify-center text-center px-6 py-12 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700"
        style={{ minHeight: Math.min(height, 260) }}
      >
        <div className="h-12 w-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
          <BarChart3 size={22} />
        </div>
        <p className="text-sm font-medium text-[#1E293B] dark:text-white">
          No spending data for this selection
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
          Record expenses or broaden your category and date filters to populate this chart.
        </p>
        {onEmptyAction && emptyActionLabel && (
          <button
            type="button"
            onClick={onEmptyAction}
            className="mt-4 min-h-[40px] px-4 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold transition-colors"
          >
            {emptyActionLabel}
          </button>
        )}
      </div>
    );
  }

  const primaryAccent = preferences.colors[0] ?? '#10B981';

  const getHeatColor = (amount: number, max: number): string => {
    if (amount <= 0 || max <= 0) return isDark ? '#1E293B' : '#F1F5F9';
    const ratio = amount / max;
    if (ratio < 0.25) return isDark ? '#064E3B' : '#D1FAE5';
    if (ratio < 0.5) return isDark ? '#047857' : '#6EE7B7';
    if (ratio < 0.75) return '#10B981';
    return '#047857';
  };

  return (
    <div className="space-y-3" ref={containerRef}>
      {showExport && chartType !== 'heatmap' && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleExportPng}
            disabled={exporting}
            className="min-h-[34px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-colors"
          >
            <Download size={13} />
            {exporting ? 'Exporting...' : 'Export PNG'}
          </button>
        </div>
      )}

      {/* 1. Pie Chart */}
      {chartType === 'pie' && (
        <div style={{ width: '100%', height }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieRows}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius="78%"
                paddingAngle={1.5}
                isAnimationActive={preferences.animations}
              >
                {pieRows.map((entry, idx) => (
                  <Cell key={`pie-${idx}`} fill={entry.color} stroke="none" />
                ))}
              </Pie>
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(_val, _name, item) => {
                  const p = item.payload as { amountMinor: number; percent: number };
                  return [`${formatMoney(p.amountMinor, currency)} (${p.percent}%)`, item.name];
                }}
              />
              {preferences.showLegend && (
                <Legend
                  wrapperStyle={{ fontSize: '12px' }}
                  formatter={(value) => (
                    <span className="text-slate-600 dark:text-slate-300">{value}</span>
                  )}
                />
              )}
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* 2. Doughnut Chart */}
      {chartType === 'doughnut' && (
        <div className="relative" style={{ width: '100%', height }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieRows}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="48%"
                innerRadius="56%"
                outerRadius="80%"
                paddingAngle={2}
                isAnimationActive={preferences.animations}
              >
                {pieRows.map((entry, idx) => (
                  <Cell key={`donut-${idx}`} fill={entry.color} stroke="none" />
                ))}
              </Pie>
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(_val, _name, item) => {
                  const p = item.payload as { amountMinor: number; percent: number };
                  return [`${formatMoney(p.amountMinor, currency)} (${p.percent}%)`, item.name];
                }}
              />
              {preferences.showLegend && (
                <Legend
                  wrapperStyle={{ fontSize: '12px' }}
                  formatter={(value) => (
                    <span className="text-slate-600 dark:text-slate-300">{value}</span>
                  )}
                />
              )}
            </PieChart>
          </ResponsiveContainer>
          <div
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
            style={{ paddingBottom: preferences.showLegend ? 28 : 0 }}
          >
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Total
            </span>
            <span className="text-base sm:text-lg font-bold text-[#1E293B] dark:text-white tabular-nums">
              {formatMoney(totalMinor, currency, { compact: totalMinor > 100000000 })}
            </span>
          </div>
        </div>
      )}

      {/* 3. Vertical Bar Chart */}
      {chartType === 'bar' && (
        <div style={{ width: '100%', height }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={tsRows} margin={{ top: 10, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={52}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(_val, _name, item) => {
                  const p = item.payload as { amountMinor: number; count: number };
                  return [
                    `${formatMoney(p.amountMinor, currency)} (${p.count} ${p.count === 1 ? 'item' : 'items'})`,
                    'Spent',
                  ];
                }}
              />
              {preferences.showLegend && (
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              )}
              <Bar
                dataKey="value"
                name="Spending"
                fill={primaryAccent}
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
                isAnimationActive={preferences.animations}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* 4. Line Chart */}
      {chartType === 'line' && (
        <div style={{ width: '100%', height }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={tsRows} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={52}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(_val, _name, item) => {
                  const p = item.payload as { amountMinor: number };
                  return [formatMoney(p.amountMinor, currency), 'Spending'];
                }}
              />
              {preferences.showLegend && <Legend wrapperStyle={{ fontSize: '12px' }} />}
              <Line
                type="monotone"
                dataKey="value"
                name="Spending Trend"
                stroke={primaryAccent}
                strokeWidth={2.5}
                dot={{ r: 3, fill: primaryAccent }}
                activeDot={{ r: 5 }}
                isAnimationActive={preferences.animations}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* 5. Area Chart */}
      {chartType === 'area' && (
        <div style={{ width: '100%', height }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={tsRows} margin={{ top: 10, right: 12, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="expensioAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={primaryAccent} stopOpacity={0.32} />
                  <stop offset="95%" stopColor={primaryAccent} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={52}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(_val, _name, item) => {
                  const p = item.payload as { amountMinor: number };
                  return [formatMoney(p.amountMinor, currency), 'Spending'];
                }}
              />
              {preferences.showLegend && <Legend wrapperStyle={{ fontSize: '12px' }} />}
              <Area
                type="monotone"
                dataKey="value"
                name="Spending Volume"
                stroke={primaryAccent}
                strokeWidth={2.5}
                fill="url(#expensioAreaFill)"
                isAnimationActive={preferences.animations}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* 6. Horizontal Bar Chart */}
      {chartType === 'horizontalBar' && (
        <div style={{ width: '100%', height: Math.max(height, pieRows.length * 42 + 40) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={pieRows}
              layout="vertical"
              margin={{ top: 8, right: 20, left: 10, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
              <XAxis
                type="number"
                tick={{ fill: axisColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fill: axisColor, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={96}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                formatter={(_val, _name, item) => {
                  const p = item.payload as { amountMinor: number; percent: number };
                  return [`${formatMoney(p.amountMinor, currency)} (${p.percent}%)`, item.payload.name];
                }}
              />
              {preferences.showLegend && <Legend wrapperStyle={{ fontSize: '12px' }} />}
              <Bar
                dataKey="value"
                name="Category Total"
                radius={[0, 6, 6, 0]}
                maxBarSize={26}
                isAnimationActive={preferences.animations}
              >
                {pieRows.map((entry, idx) => (
                  <Cell key={`hbar-${idx}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* 7. Calendar Heatmap */}
      {chartType === 'heatmap' && (
        <div className="space-y-3">
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {getWeekdayLabels(weekStartDay).map((lbl) => (
              <div key={lbl}>{lbl}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: heatmapData.padCount }, (_, i) => (
              <div key={`pad-${i}`} className="aspect-square rounded-lg" />
            ))}
            {heatmapData.days.map((d) => (
              <button
                key={d.dateKey}
                type="button"
                onMouseEnter={() => setHoveredDay(d)}
                onFocus={() => setHoveredDay(d)}
                onMouseLeave={() => setHoveredDay(null)}
                aria-label={`${d.dateKey}: ${formatMoney(d.totalMinor, currency)} across ${d.count} ${d.count === 1 ? 'expense' : 'expenses'}`}
                className="aspect-square rounded-lg flex flex-col items-center justify-center text-[11px] font-medium tabular-nums transition-transform hover:scale-105"
                style={{
                  backgroundColor: getHeatColor(d.totalMinor, heatmapData.maxMinor),
                  color:
                    d.totalMinor > 0 && heatmapData.maxMinor > 0 && d.totalMinor / heatmapData.maxMinor >= 0.5
                      ? '#FFFFFF'
                      : isDark
                      ? '#CBD5E1'
                      : '#334155',
                }}
              >
                {d.day}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
            <div className="min-h-[18px] tabular-nums">
              {hoveredDay ? (
                <span>
                  <strong className="text-[#1E293B] dark:text-white">{hoveredDay.dateKey}</strong>:{' '}
                  {formatMoney(hoveredDay.totalMinor, currency)} · {hoveredDay.count}{' '}
                  {hoveredDay.count === 1 ? 'expense' : 'expenses'}
                </span>
              ) : (
                <span>Hover or tap a day to inspect spending intensity.</span>
              )}
            </div>
            {preferences.showLegend && (
              <div className="flex items-center gap-1.5">
                <span>Low</span>
                {[0, 0.2, 0.45, 0.7, 1].map((r) => (
                  <span
                    key={r}
                    className="h-3 w-3 rounded-sm inline-block"
                    style={{
                      backgroundColor: getHeatColor(
                        r === 0 ? 0 : Math.max(1, r * heatmapData.maxMinor),
                        heatmapData.maxMinor
                      ),
                    }}
                  />
                ))}
                <span>High</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Accessible summary for screen readers */}
      <p className="sr-only">
        {title}. Total spending is {formatMoney(totalMinor, currency)} across {expenses.length}{' '}
        {expenses.length === 1 ? 'expense' : 'expenses'} and {categoryData.length}{' '}
        {categoryData.length === 1 ? 'category' : 'categories'}.
      </p>
    </div>
  );
};
