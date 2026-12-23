import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  Category,
  Expense,
  ExpenseSortOption,
  PAYMENT_METHODS,
} from '../types';
import { buildExpensesCsv } from '../lib/analytics';
import { downloadBlobFile } from '../lib/chartExport';
import { formatDateDisplay } from '../lib/dates';
import { formatMoney, parseAmountToMinor, sumMinor } from '../lib/money';
import { CategoryIcon } from './CategoryIcon';

interface ExpensesViewProps {
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
  onAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onViewExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => Promise<void>;
}

export const ExpensesView: React.FC<ExpensesViewProps> = ({
  expenses,
  categories,
  settings,
  onAddExpense,
  onEditExpense,
  onViewExpense,
  onDeleteExpense,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [minAmountStr, setMinAmountStr] = useState('');
  const [maxAmountStr, setMaxAmountStr] = useState('');
  const [sortBy, setSortBy] = useState<ExpenseSortOption>('newest');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minParsed = minAmountStr.trim()
      ? parseAmountToMinor(minAmountStr, settings.currency)
      : null;
    const maxParsed = maxAmountStr.trim()
      ? parseAmountToMinor(maxAmountStr, settings.currency)
      : null;

    const list = expenses.filter((e) => {
      if (categoryFilter !== 'all' && e.categoryId !== categoryFilter) return false;
      if (paymentFilter !== 'all' && (e.paymentMethod ?? '') !== paymentFilter) return false;
      if (dateFrom && e.date < dateFrom) return false;
      if (dateTo && e.date > dateTo) return false;
      if (minParsed?.ok && e.currency === settings.currency && e.amountMinor < minParsed.value) {
        return false;
      }
      if (maxParsed?.ok && e.currency === settings.currency && e.amountMinor > maxParsed.value) {
        return false;
      }
      if (q) {
        const catName = (catMap.get(e.categoryId)?.name ?? '').toLowerCase();
        const hay = `${e.title ?? ''} ${e.description ?? ''} ${e.notes ?? ''} ${e.paymentMethod ?? ''} ${catName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    switch (sortBy) {
      case 'oldest':
        sorted.sort((a, b) =>
          a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date)
        );
        break;
      case 'highest':
        sorted.sort((a, b) => b.amountMinor - a.amountMinor);
        break;
      case 'lowest':
        sorted.sort((a, b) => a.amountMinor - b.amountMinor);
        break;
      case 'newest':
      default:
        sorted.sort((a, b) =>
          a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)
        );
        break;
    }
    return sorted;
  }, [
    expenses,
    search,
    categoryFilter,
    paymentFilter,
    dateFrom,
    dateTo,
    minAmountStr,
    maxAmountStr,
    sortBy,
    settings.currency,
    catMap,
  ]);

  const activeCurrencyFiltered = useMemo(
    () => filtered.filter((e) => e.currency === settings.currency),
    [filtered, settings.currency]
  );

  const filteredTotalMinor = useMemo(
    () => sumMinor(activeCurrencyFiltered.map((e) => e.amountMinor)),
    [activeCurrencyFiltered]
  );

  const selectedList = useMemo(
    () => filtered.filter((e) => selectedIds.has(e.id)),
    [filtered, selectedIds]
  );

  const selectedTotalMinor = useMemo(
    () =>
      sumMinor(
        selectedList
          .filter((e) => e.currency === settings.currency)
          .map((e) => e.amountMinor)
      ),
    [selectedList, settings.currency]
  );

  const hasOtherCurrencySelected = selectedList.some((e) => e.currency !== settings.currency);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedIds(new Set(filtered.map((e) => e.id)));
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setPaymentFilter('all');
    setDateFrom('');
    setDateTo('');
    setMinAmountStr('');
    setMaxAmountStr('');
  };

  const hasActiveFilters =
    search !== '' ||
    categoryFilter !== 'all' ||
    paymentFilter !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '' ||
    minAmountStr !== '' ||
    maxAmountStr !== '';

  const exportCsv = (subset: Expense[], label: string) => {
    const csv = buildExpensesCsv(subset, categories);
    downloadBlobFile(csv, `expensio-${label}.csv`, 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E293B] dark:text-white">
            Expense History
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
            {filtered.length} {filtered.length === 1 ? 'record' : 'records'} · Total:{' '}
            <strong className="text-[#1E293B] dark:text-white">
              {formatMoney(filteredTotalMinor, settings.currency)}
            </strong>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={() => exportCsv(filtered, hasActiveFilters ? 'filtered' : 'all')}
              className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-[#1E293B] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download size={15} />
              Export CSV
            </button>
          )}
          <button
            type="button"
            onClick={onAddExpense}
            className="min-h-[42px] px-4 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus size={16} />
            Add Expense
          </button>
        </div>
      </div>

      {/* Search + Sort + Filter toggle */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, category, description, notes..."
              aria-label="Search expenses"
              className="w-full min-h-[42px] pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ExpenseSortOption)}
              aria-label="Sort expenses"
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-[#1E293B] dark:text-white"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="highest">Highest amount</option>
              <option value="lowest">Lowest amount</option>
            </select>

            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                showFilters || hasActiveFilters
                  ? 'border-[#10B981] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
              aria-expanded={showFilters}
            >
              <SlidersHorizontal size={15} />
              Filters
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label htmlFor="filter-cat" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Category
              </label>
              <select
                id="filter-cat"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#1E293B] dark:text-white"
              >
                <option value="all">All categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}{cat.archived ? ' (Archived)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="filter-pay" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Payment Method
              </label>
              <select
                id="filter-pay"
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#1E293B] dark:text-white"
              >
                <option value="all">All methods</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label htmlFor="filter-from" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  From Date
                </label>
                <input
                  id="filter-from"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full min-h-[38px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#1E293B] dark:text-white tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="filter-to" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  To Date
                </label>
                <input
                  id="filter-to"
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full min-h-[38px] px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#1E293B] dark:text-white tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label htmlFor="filter-min" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Min Amount
                </label>
                <input
                  id="filter-min"
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={minAmountStr}
                  onChange={(e) => setMinAmountStr(e.target.value)}
                  className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#1E293B] dark:text-white tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="filter-max" className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Max Amount
                </label>
                <input
                  id="filter-max"
                  type="text"
                  inputMode="decimal"
                  placeholder="Any"
                  value={maxAmountStr}
                  onChange={(e) => setMaxAmountStr(e.target.value)}
                  className="w-full min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-[#1E293B] dark:text-white tabular-nums"
                />
              </div>
            </div>

            {hasActiveFilters && (
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#EF4444] hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-1"
                >
                  <X size={14} />
                  Clear all filters
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Select & Sum bar */}
      {filtered.length > 0 && (
        <div className="rounded-2xl bg-[#0F172A] dark:bg-slate-800 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs sm:text-sm">
            <button
              type="button"
              onClick={selectedList.length === filtered.length ? clearSelection : selectAllFiltered}
              className="flex items-center gap-1.5 font-medium text-emerald-300 hover:text-emerald-200 whitespace-nowrap"
            >
              {selectedList.length === filtered.length ? (
                <CheckSquare size={16} />
              ) : (
                <Square size={16} />
              )}
              {selectedList.length === filtered.length ? 'Deselect all' : 'Select all'}
            </button>
            <span className="text-slate-400" aria-hidden="true">
              |
            </span>
            <span className="tabular-nums">
              {selectedList.length} selected · Sum:{' '}
              <strong className="text-white">
                {formatMoney(selectedTotalMinor, settings.currency)}
              </strong>
              {hasOtherCurrencySelected && (
                <span className="ml-1.5 text-[11px] text-amber-300">
                  ({settings.currency} only)
                </span>
              )}
            </span>
          </div>

          {selectedList.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => exportCsv(selectedList, 'selected')}
                className="min-h-[34px] px-3 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download size={13} />
                Export Selected
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className="min-h-[34px] px-2.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-medium whitespace-nowrap"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      )}

      {/* List */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <p className="text-base font-semibold text-[#1E293B] dark:text-white">
            {expenses.length === 0 ? 'No expenses recorded yet' : 'No matching expenses'}
          </p>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            {expenses.length === 0
              ? 'Tap Add Expense to record your first spending entry.'
              : 'Try broadening your search terms or clearing active filters.'}
          </p>
          {expenses.length === 0 ? (
            <button
              type="button"
              onClick={onAddExpense}
              className="min-h-[42px] px-4 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus size={15} />
              Add Expense
            </button>
          ) : (
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-[#1E293B] dark:text-slate-200"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {filtered.map((exp) => {
            const cat = catMap.get(exp.categoryId);
            const checked = selectedIds.has(exp.id);
            const label = exp.title || cat?.name || 'Expense';
            return (
              <div
                key={exp.id}
                className={`px-4 py-3.5 flex items-center gap-3 transition-colors ${
                  checked ? 'bg-emerald-50/50 dark:bg-emerald-950/20' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleSelect(exp.id)}
                  className="min-h-[40px] min-w-[32px] flex items-center justify-center text-slate-400 hover:text-[#10B981] shrink-0"
                  aria-label={checked ? `Deselect ${label}` : `Select ${label}`}
                  aria-pressed={checked}
                >
                  {checked ? (
                    <CheckSquare size={18} className="text-[#10B981]" />
                  ) : (
                    <Square size={18} />
                  )}
                </button>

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
                      {label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {cat?.name ?? 'Removed category'} · {formatDateDisplay(exp.date, settings.dateFormat)}
                      {exp.paymentMethod ? ` · ${exp.paymentMethod}` : ''}
                      {exp.receiptId ? ' · Receipt' : ''}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <span className="text-sm sm:text-base font-bold text-[#1E293B] dark:text-white tabular-nums mr-1">
                    {formatMoney(exp.amountMinor, exp.currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onEditExpense(exp)}
                    className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-slate-400 hover:text-[#10B981] hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label={`Edit ${label}`}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteExpense(exp)}
                    className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-slate-400 hover:text-[#EF4444] hover:bg-red-50 dark:hover:bg-red-950/40"
                    aria-label={`Delete ${label}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
