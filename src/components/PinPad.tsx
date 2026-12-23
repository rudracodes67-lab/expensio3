import React, { useEffect } from 'react';
import { Delete } from 'lucide-react';

interface PinPadProps {
  value: string;
  length: 4 | 6;
  disabled?: boolean;
  error?: boolean;
  onChange: (next: string) => void;
  onComplete?: (pin: string) => void;
  ariaLabel?: string;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'];

export const PinPad: React.FC<PinPadProps> = ({
  value,
  length,
  disabled = false,
  error = false,
  onChange,
  onComplete,
  ariaLabel = 'PIN entry keypad',
}) => {
  const pushDigit = (digit: string) => {
    if (disabled || value.length >= length) return;
    const next = value + digit;
    onChange(next);
    if (next.length === length && onComplete) {
      setTimeout(() => onComplete(next), 90);
    }
  };

  const popDigit = () => {
    if (disabled || value.length === 0) return;
    onChange(value.slice(0, -1));
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (disabled) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        pushDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        popDigit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onChange('');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="flex flex-col items-center gap-6" role="group" aria-label={ariaLabel}>
      {/* Hidden PIN dots */}
      <div
        className="flex items-center justify-center gap-4"
        aria-live="polite"
        aria-label={`${value.length} of ${length} digits entered`}
      >
        {Array.from({ length }, (_, idx) => {
          const filled = idx < value.length;
          return (
            <div
              key={idx}
              className={`h-4 w-4 rounded-full transition-all duration-150 ${
                error
                  ? 'bg-[#EF4444] scale-110'
                  : filled
                  ? 'bg-[#10B981] scale-110'
                  : 'bg-slate-200 dark:bg-slate-700 border border-slate-300 dark:border-slate-600'
              }`}
            />
          );
        })}
      </div>

      {/* Numeric grid */}
      <div className="grid grid-cols-3 gap-3 w-full max-w-[264px]">
        {KEYS.map((key, idx) => {
          if (key === '') {
            return (
              <button
                key={`clear-${idx}`}
                type="button"
                disabled={disabled || value.length === 0}
                onClick={() => onChange('')}
                className="h-14 rounded-2xl text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors"
                aria-label="Clear PIN"
              >
                Clear
              </button>
            );
          }

          if (key === 'back') {
            return (
              <button
                key="back"
                type="button"
                disabled={disabled || value.length === 0}
                onClick={popDigit}
                className="h-14 rounded-2xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 disabled:opacity-30 transition-all"
                aria-label="Delete last digit"
              >
                <Delete size={20} />
              </button>
            );
          }

          return (
            <button
              key={key}
              type="button"
              disabled={disabled}
              onClick={() => pushDigit(key)}
              className="h-14 rounded-2xl bg-slate-100 dark:bg-slate-800/90 text-xl font-semibold text-[#1E293B] dark:text-white hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 disabled:opacity-40 transition-all tabular-nums shadow-xs"
              aria-label={`Digit ${key}`}
            >
              {key}
            </button>
          );
        })}
      </div>
    </div>
  );
};
