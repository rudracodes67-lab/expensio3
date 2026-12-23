import React from 'react';
import { Copy, Pencil, Trash2, X } from 'lucide-react';
import { Category, DateFormatOption, Expense, ReceiptRecord } from '../types';
import { formatMoney } from '../lib/money';
import { formatDateDisplay } from '../lib/dates';
import { CategoryIcon } from './CategoryIcon';

interface ExpenseDetailModalProps {
  expense: Expense | null;
  category: Category | undefined;
  receipt: ReceiptRecord | null;
  dateFormat: DateFormatOption;
  onEdit: (expense: Expense) => void;
  onDuplicate: (expense: Expense) => Promise<void>;
  onDelete: (expense: Expense) => Promise<void>;
  onClose: () => void;
}

export const ExpenseDetailModal: React.FC<ExpenseDetailModalProps> = ({
  expense,
  category,
  receipt,
  dateFormat,
  onEdit,
  onDuplicate,
  onDelete,
  onClose,
}) => {
  if (!expense) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-11 w-11 rounded-2xl flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: category?.color ?? '#64748B' }}
            >
              <CategoryIcon name={category?.icon ?? 'Tag'} size={20} />
            </div>
            <div className="min-w-0">
              <h2
                id="expense-detail-title"
                className="text-base font-semibold text-[#1E293B] dark:text-white truncate"
              >
                {expense.title || category?.name || 'Expense'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {category?.name ?? 'Removed category'} · {formatDateDisplay(expense.date, dateFormat)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close expense details"
          >
            <X size={20} />
          </button>
        </div>

        <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-4 text-center">
          <div className="text-xs text-slate-500 dark:text-slate-400">Amount Spent</div>
          <div className="mt-1 text-3xl font-bold text-[#1E293B] dark:text-white tabular-nums">
            {formatMoney(expense.amountMinor, expense.currency)}
          </div>
        </div>

        <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
          <div className="py-2.5 flex justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Date</dt>
            <dd className="font-medium text-[#1E293B] dark:text-white tabular-nums">
              {formatDateDisplay(expense.date, dateFormat)}
            </dd>
          </div>
          <div className="py-2.5 flex justify-between gap-4">
            <dt className="text-slate-500 dark:text-slate-400">Category</dt>
            <dd className="font-medium text-[#1E293B] dark:text-white">
              {category?.name ?? 'Removed category'}
            </dd>
          </div>
          {expense.paymentMethod && (
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500 dark:text-slate-400">Payment Method</dt>
              <dd className="font-medium text-[#1E293B] dark:text-white">
                {expense.paymentMethod}
              </dd>
            </div>
          )}
          {expense.description && (
            <div className="py-2.5 space-y-1">
              <dt className="text-slate-500 dark:text-slate-400">Description</dt>
              <dd className="text-[#1E293B] dark:text-slate-200">{expense.description}</dd>
            </div>
          )}
          {expense.notes && (
            <div className="py-2.5 space-y-1">
              <dt className="text-slate-500 dark:text-slate-400">Notes</dt>
              <dd className="text-[#1E293B] dark:text-slate-200 whitespace-pre-wrap">
                {expense.notes}
              </dd>
            </div>
          )}
        </dl>

        {receipt && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Receipt Attachment ({receipt.name})
            </div>
            <img
              src={receipt.dataUrl}
              alt={`Receipt for ${expense.title || category?.name || 'expense'}`}
              className="w-full max-h-64 object-contain rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit(expense);
            }}
            className="min-h-[44px] rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Pencil size={14} />
            Edit
          </button>
          <button
            type="button"
            onClick={async () => {
              await onDuplicate(expense);
              onClose();
            }}
            className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-[#1E293B] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Copy size={14} />
            Duplicate
          </button>
          <button
            type="button"
            onClick={async () => {
              await onDelete(expense);
              onClose();
            }}
            className="min-h-[44px] rounded-xl border border-red-200 dark:border-red-900 text-[#EF4444] hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Trash2 size={14} />
            Delete
          </button>
        </div>
      </div>
    </div>
  );
};
