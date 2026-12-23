import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  disabled?: boolean;
  hasError?: boolean;
  className?: string;
  ariaDescribedBy?: string;
}

export const PasswordInput: React.FC<PasswordInputProps> = ({
  id,
  value,
  onChange,
  placeholder,
  autoComplete = 'new-password',
  disabled = false,
  hasError = false,
  className = '',
  ariaDescribedBy,
}) => {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative flex items-center">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        disabled={disabled}
        aria-invalid={hasError || undefined}
        aria-describedby={ariaDescribedBy}
        className={`w-full min-h-[46px] pl-3.5 pr-11 rounded-xl border bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors disabled:opacity-60 ${
          hasError
            ? 'border-[#EF4444] focus:border-[#EF4444]'
            : 'border-slate-200 dark:border-slate-700 focus:border-[#10B981]'
        } ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        disabled={disabled}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="absolute right-1.5 min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-[#1E293B] dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors disabled:opacity-50"
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );
};
