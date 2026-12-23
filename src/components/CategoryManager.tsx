import React, { useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  Category,
  CATEGORY_ICON_NAMES,
  DEFAULT_CHART_COLORS,
  Expense,
  SUGGESTED_CATEGORIES,
} from '../types';
import { formatMoney, sumMinor } from '../lib/money';
import { CategoryIcon } from './CategoryIcon';

interface CategoryManagerProps {
  categories: Category[];
  expenses: Expense[];
  currency: string;
  onSaveCategory: (data: {
    id?: string;
    name: string;
    icon: string;
    color: string;
    archived?: boolean;
  }) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
}

export const CategoryManager: React.FC<CategoryManagerProps> = ({
  categories,
  expenses,
  currency,
  onSaveCategory,
  onDeleteCategory,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>('Tag');
  const [color, setColor] = useState(DEFAULT_CHART_COLORS[0]);
  const [formError, setFormError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const usageMap = new Map<string, { count: number; totalMinor: number }>();
  for (const exp of expenses) {
    if (exp.currency !== currency) continue;
    const prev = usageMap.get(exp.categoryId) ?? { count: 0, totalMinor: 0 };
    usageMap.set(exp.categoryId, {
      count: prev.count + 1,
      totalMinor: sumMinor([prev.totalMinor, exp.amountMinor]),
    });
  }

  const totalCountById = new Map<string, number>();
  for (const exp of expenses) {
    totalCountById.set(exp.categoryId, (totalCountById.get(exp.categoryId) ?? 0) + 1);
  }

  const existingNamesLower = new Set(categories.map((c) => c.name.toLowerCase()));
  const availableSuggestions = SUGGESTED_CATEGORIES.filter(
    (s) => !existingNamesLower.has(s.name.toLowerCase())
  );

  const openNew = () => {
    setEditingId(null);
    setName('');
    setIcon('Tag');
    setColor(DEFAULT_CHART_COLORS[categories.length % DEFAULT_CHART_COLORS.length]);
    setFormError(null);
    setShowForm(true);
  };

  const openEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setIcon(cat.icon);
    setColor(cat.color);
    setFormError(null);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError('Please enter a category name.');
      return;
    }
    const dup = categories.find(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase() && c.id !== editingId
    );
    if (dup) {
      setFormError('A category with this name already exists.');
      return;
    }
    await onSaveCategory({
      id: editingId ?? undefined,
      name: trimmed,
      icon,
      color,
    });
    setShowForm(false);
    setEditingId(null);
    setName('');
  };

  const activeCategories = categories.filter((c) => !c.archived);
  const archivedCategories = categories.filter((c) => c.archived);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-[#1E293B] dark:text-white">
            Your Categories
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Create custom categories or pick from suggestions below. Unused categories can be deleted safely.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="min-h-[40px] px-3.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Plus size={16} />
          New Category
        </button>
      </div>

      {/* Add/Edit inline panel */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-[#1E293B] dark:text-white">
              {editingId ? 'Edit Category' : 'Create Category'}
            </h4>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
              aria-label="Cancel category form"
            >
              <X size={16} />
            </button>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="category-name-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Category Name
            </label>
            <input
              id="category-name-input"
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setFormError(null);
              }}
              placeholder="e.g. Groceries, Petrol, Rent"
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#1E293B] dark:text-white"
            />
            {formError && (
              <p role="alert" className="text-xs text-[#EF4444]">
                {formError}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Color
            </span>
            <div className="flex flex-wrap gap-2">
              {DEFAULT_CHART_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Select color ${hex}`}
                  className={`h-8 w-8 rounded-full transition-transform ${
                    color === hex ? 'ring-2 ring-offset-2 ring-[#10B981] scale-105 dark:ring-offset-slate-900' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <label className="h-8 w-8 rounded-full border border-slate-300 dark:border-slate-600 flex items-center justify-center overflow-hidden cursor-pointer" title="Custom color">
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-10 w-10 cursor-pointer border-0 p-0"
                  aria-label="Pick custom category color"
                />
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Icon
            </span>
            <div className="grid grid-cols-7 sm:grid-cols-11 gap-1.5">
              {CATEGORY_ICON_NAMES.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  aria-label={`Icon ${ic}`}
                  className={`h-9 w-9 rounded-xl flex items-center justify-center border transition-colors ${
                    icon === ic
                      ? 'border-[#10B981] bg-emerald-50 dark:bg-emerald-950/50 text-[#10B981]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  <CategoryIcon name={ic} size={16} />
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold"
            >
              {editingId ? 'Save Changes' : 'Create Category'}
            </button>
          </div>
        </form>
      )}

      {/* Active categories list */}
      {activeCategories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center space-y-1">
          <p className="text-sm font-medium text-[#1E293B] dark:text-white">
            No categories created yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Create your own category above or tap any suggestion below to add it instantly.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {activeCategories.map((cat) => {
            const stats = usageMap.get(cat.id) ?? { count: 0, totalMinor: 0 };
            const totalUsed = totalCountById.get(cat.id) ?? 0;
            return (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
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
                      {totalUsed} {totalUsed === 1 ? 'expense' : 'expenses'}
                      {stats.totalMinor > 0 && ` · ${formatMoney(stats.totalMinor, currency)}`}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#1E293B] dark:hover:text-white"
                    aria-label={`Edit category ${cat.name}`}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveCategory({
                        id: cat.id,
                        name: cat.name,
                        icon: cat.icon,
                        color: cat.color,
                        archived: true,
                      })
                    }
                    className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:text-[#F59E0B]"
                    aria-label={`Archive category ${cat.name}`}
                    title="Archive category"
                  >
                    <Archive size={15} />
                  </button>
                  {totalUsed === 0 && (
                    <button
                      type="button"
                      onClick={() => onDeleteCategory(cat.id)}
                      className="min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-[#EF4444]"
                      aria-label={`Delete unused category ${cat.name}`}
                      title="Delete unused category"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Archived categories */}
      {archivedCategories.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Archived Categories
          </h4>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 overflow-hidden">
            {archivedCategories.map((cat) => {
              const totalUsed = totalCountById.get(cat.id) ?? 0;
              return (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 opacity-80"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-white shrink-0 opacity-75"
                      style={{ backgroundColor: cat.color }}
                    >
                      <CategoryIcon name={cat.icon} size={15} />
                    </div>
                    <span className="text-sm text-slate-700 dark:text-slate-300 truncate">
                      {cat.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onSaveCategory({
                          id: cat.id,
                          name: cat.name,
                          icon: cat.icon,
                          color: cat.color,
                          archived: false,
                        })
                      }
                      className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-[#10B981] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-1"
                    >
                      <ArchiveRestore size={14} />
                      Restore
                    </button>
                    {totalUsed === 0 && (
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(cat.id)}
                        className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-500 hover:text-[#EF4444]"
                        aria-label={`Delete archived category ${cat.name}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Suggestions — added only when clicked */}
      {availableSuggestions.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Suggested Categories (tap to add)
            </h4>
          </div>
          <div className="flex flex-wrap gap-2">
            {availableSuggestions.map((tpl) => (
              <button
                key={tpl.name}
                type="button"
                aria-label={`Add category ${tpl.name}`}
                onClick={() =>
                  onSaveCategory({
                    name: tpl.name,
                    icon: tpl.icon,
                    color: tpl.color,
                  })
                }
                className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#10B981] text-xs font-medium text-[#1E293B] dark:text-slate-200 flex items-center gap-1.5 transition-colors"
              >
                <span style={{ color: tpl.color }} className="flex items-center">
                  <CategoryIcon name={tpl.icon} size={14} />
                </span>
                {tpl.name}
                <Plus size={12} className="text-slate-400" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
