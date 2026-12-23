import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import {
  Category,
  DEFAULT_CHART_COLORS,
  Expense,
  PAYMENT_METHODS,
  PaymentMethod,
  ReceiptRecord,
  SUGGESTED_CATEGORIES,
} from '../types';
import { getCurrencyConfig, minorToInputString, parseAmountToMinor } from '../lib/money';
import { getTodayKey, isValidDateKey } from '../lib/dates';
import { generateId, optimizeReceiptImage } from '../lib/db';
import { CategoryIcon } from './CategoryIcon';

interface ExpenseFormModalProps {
  open: boolean;
  editingExpense: Expense | null;
  categories: Category[];
  currency: string;
  initialReceipt: ReceiptRecord | null;
  onQuickAddCategory: (data: { name: string; icon: string; color: string }) => Promise<Category>;
  onSave: (
    expenseData: {
      id?: string;
      amountMinor: number;
      currency: string;
      categoryId: string;
      date: string;
      title?: string;
      description?: string;
      paymentMethod?: PaymentMethod;
      notes?: string;
      receiptAction?:
        | { type: 'keep' }
        | { type: 'replace'; receipt: ReceiptRecord }
        | { type: 'remove' };
    }
  ) => Promise<void>;
  onClose: () => void;
}

export const ExpenseFormModal: React.FC<ExpenseFormModalProps> = ({
  open,
  editingExpense,
  categories,
  currency,
  initialReceipt,
  onQuickAddCategory,
  onSave,
  onClose,
}) => {
  const activeCurrency = editingExpense?.currency ?? currency;
  const currencyCfg = getCurrencyConfig(activeCurrency);
  const activeCategories = categories.filter((c) => !c.archived);

  const [amountStr, setAmountStr] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(getTodayKey());
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Quick category creator
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  // Receipt attachment state
  const [receiptPreview, setReceiptPreview] = useState<ReceiptRecord | null>(null);
  const [receiptChanged, setReceiptChanged] = useState<'keep' | 'replace' | 'remove'>('keep');
  const [optimizingImg, setOptimizingImg] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (editingExpense) {
      setAmountStr(minorToInputString(editingExpense.amountMinor, editingExpense.currency));
      setCategoryId(editingExpense.categoryId);
      setDate(editingExpense.date);
      setTitle(editingExpense.title ?? '');
      setDescription(editingExpense.description ?? '');
      setPaymentMethod(editingExpense.paymentMethod ?? '');
      setNotes(editingExpense.notes ?? '');
      setReceiptPreview(initialReceipt);
      setReceiptChanged('keep');
    } else {
      setAmountStr('');
      setCategoryId(activeCategories[0]?.id ?? '');
      setDate(getTodayKey());
      setTitle('');
      setDescription('');
      setPaymentMethod('');
      setNotes('');
      setReceiptPreview(null);
      setReceiptChanged('keep');
    }
    setError(null);
    setSubmitting(false);
    setShowNewCat(false);
    setNewCatName('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingExpense, initialReceipt]);

  if (!open) return null;

  const handleReceiptPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setOptimizingImg(true);
    setError(null);
    try {
      const optimized = await optimizeReceiptImage(file);
      const record: ReceiptRecord = {
        id: generateId('rcpt'),
        dataUrl: optimized.dataUrl,
        mimeType: optimized.mimeType,
        sizeBytes: optimized.sizeBytes,
        name: optimized.name,
        createdAt: new Date().toISOString(),
      };
      setReceiptPreview(record);
      setReceiptChanged('replace');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process receipt image.');
    } finally {
      setOptimizingImg(false);
    }
  };

  const handleQuickCreateCategory = async (nameToAdd: string, iconName = 'Tag', hex?: string) => {
    const trimmed = nameToAdd.trim();
    if (!trimmed) return;
    const existing = categories.find((c) => c.name.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      setCategoryId(existing.id);
      setShowNewCat(false);
      setNewCatName('');
      return;
    }
    const created = await onQuickAddCategory({
      name: trimmed,
      icon: iconName,
      color: hex ?? DEFAULT_CHART_COLORS[categories.length % DEFAULT_CHART_COLORS.length],
    });
    setCategoryId(created.id);
    setShowNewCat(false);
    setNewCatName('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const parsed = parseAmountToMinor(amountStr, activeCurrency);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    if (!categoryId) {
      setError('Please select or create a category.');
      return;
    }
    if (!isValidDateKey(date)) {
      setError('Please choose a valid expense date.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSave({
        id: editingExpense?.id,
        amountMinor: parsed.value,
        currency: activeCurrency,
        categoryId,
        date,
        title: title.trim() || undefined,
        description: description.trim() || undefined,
        paymentMethod: paymentMethod || undefined,
        notes: notes.trim() || undefined,
        receiptAction:
          receiptChanged === 'replace' && receiptPreview
            ? { type: 'replace', receipt: receiptPreview }
            : receiptChanged === 'remove'
            ? { type: 'remove' }
            : { type: 'keep' },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save expense.');
      setSubmitting(false);
    }
  };

  // Show editable category list plus current category if archived
  const selectableCategories =
    editingExpense && !activeCategories.some((c) => c.id === editingExpense.categoryId)
      ? [
          ...activeCategories,
          ...categories.filter((c) => c.id === editingExpense.categoryId),
        ]
      : activeCategories;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-form-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-100 dark:border-slate-800">
          <h2
            id="expense-form-title"
            className="text-lg font-semibold text-[#1E293B] dark:text-white"
          >
            {editingExpense ? 'Edit Expense' : 'Add Expense'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close expense form"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5" noValidate>
          {error && (
            <div
              role="alert"
              className="text-xs font-medium text-[#EF4444] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl px-3.5 py-2.5"
            >
              {error}
            </div>
          )}

          {/* Amount */}
          <div className="space-y-1.5">
            <label
              htmlFor="expense-amount-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Amount ({currencyCfg.code}) *
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-lg font-semibold text-[#10B981] tabular-nums">
                {currencyCfg.symbol}
              </span>
              <input
                id="expense-amount-input"
                type="text"
                inputMode="decimal"
                autoFocus
                required
                value={amountStr}
                onChange={(e) => {
                  setAmountStr(e.target.value);
                  setError(null);
                }}
                placeholder={currencyCfg.decimals === 0 ? '500' : '0.00'}
                className="w-full min-h-[54px] pl-12 pr-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-2xl font-bold text-[#1E293B] dark:text-white tabular-nums"
              />
            </div>
          </div>

          {/* Category */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="expense-category-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Category *
              </label>
              <button
                type="button"
                onClick={() => setShowNewCat(!showNewCat)}
                className="text-xs font-medium text-[#10B981] hover:underline flex items-center gap-1"
              >
                <Plus size={13} />
                {showNewCat ? 'Close' : 'New category'}
              </button>
            </div>

            {selectableCategories.length > 0 && (
              <select
                id="expense-category-select"
                required
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setError(null);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white"
              >
                <option value="">Select a category...</option>
                {selectableCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}{cat.archived ? ' (Archived)' : ''}
                  </option>
                ))}
              </select>
            )}

            {(selectableCategories.length === 0 || showNewCat) && (
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-3.5 space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Type a custom category name"
                    className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#1E293B] dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={!newCatName.trim()}
                    onClick={() => handleQuickCreateCategory(newCatName)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 disabled:opacity-40 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_CATEGORIES.slice(0, 8).map((tpl) => (
                    <button
                      key={tpl.name}
                      type="button"
                      aria-label={`Add category ${tpl.name}`}
                      onClick={() => handleQuickCreateCategory(tpl.name, tpl.icon, tpl.color)}
                      className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-300 hover:border-[#10B981] flex items-center gap-1"
                    >
                      <span style={{ color: tpl.color }} className="flex items-center">
                        <CategoryIcon name={tpl.icon} size={12} />
                      </span>
                      {tpl.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Date + Payment Method */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="expense-date-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Date *
              </label>
              <input
                id="expense-date-input"
                type="date"
                required
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setError(null);
                }}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="expense-payment-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Payment Method
              </label>
              <select
                id="expense-payment-select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod | '')}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white"
              >
                <option value="">Not specified</option>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional Title */}
          <div className="space-y-1.5">
            <label
              htmlFor="expense-title-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Title (optional)
            </label>
            <input
              id="expense-title-input"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Lunch, Monthly electricity bill"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="expense-desc-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Description (optional)
            </label>
            <input
              id="expense-desc-input"
              type="text"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short details about this purchase"
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white"
            />
          </div>

          {/* Receipt attachment */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Receipt Attachment (optional, encrypted locally)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleReceiptPick}
              className="hidden"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleReceiptPick}
              className="hidden"
            />

            {receiptPreview ? (
              <div className="flex items-center gap-3 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
                <img
                  src={receiptPreview.dataUrl}
                  alt="Receipt preview"
                  className="h-16 w-16 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-[#1E293B] dark:text-white truncate">
                    {receiptPreview.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {Math.round(receiptPreview.sizeBytes / 1024)} KB optimized
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-600 text-xs font-medium text-slate-700 dark:text-slate-200"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReceiptPreview(null);
                      setReceiptChanged('remove');
                    }}
                    className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#EF4444] hover:bg-red-50 dark:hover:bg-red-950/40"
                    aria-label="Remove receipt attachment"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={optimizingImg}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 min-h-[42px] px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-[#10B981] text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center justify-center gap-2 transition-colors"
                >
                  <ImagePlus size={16} />
                  {optimizingImg ? 'Optimizing...' : 'Upload Receipt'}
                </button>
                <button
                  type="button"
                  disabled={optimizingImg}
                  onClick={() => cameraInputRef.current?.click()}
                  className="min-h-[42px] px-3.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-[#10B981] text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Camera size={16} />
                  Camera
                </button>
              </div>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <label
              htmlFor="expense-notes-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Notes (optional)
            </label>
            <textarea
              id="expense-notes-input"
              rows={2}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Extra reminders or reference notes"
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white resize-none"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || optimizingImg}
              className="flex-1 min-h-[48px] rounded-xl bg-[#10B981] hover:bg-emerald-600 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {submitting
                ? 'Saving...'
                : editingExpense
                ? 'Save Changes'
                : 'Add Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
