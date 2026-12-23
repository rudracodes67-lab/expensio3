import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { ProfileFieldErrors, validateProfilePasswordFields } from '../lib/validation';
import { Logo } from './Logo';
import { PasswordInput } from './PasswordInput';

interface ProfileMigrationScreenProps {
  existingExpenseCount: number;
  existingCategoryCount: number;
  existingPinLength: 4 | 6;
  onComplete: (data: {
    fullName: string;
    age: number;
    password: string;
  }) => Promise<void>;
  onLockNow: () => void;
}

export const ProfileMigrationScreen: React.FC<ProfileMigrationScreenProps> = ({
  existingExpenseCount,
  existingCategoryCount,
  existingPinLength,
  onComplete,
  onLockNow,
}) => {
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<ProfileFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const result = validateProfilePasswordFields({
      fullName,
      age,
      password,
      confirmPassword,
    });
    setErrors(result.errors);
    setSubmitError(null);
    if (!result.ok || !result.fullName || !result.age) return;

    setSubmitting(true);
    try {
      await onComplete({
        fullName: result.fullName,
        age: result.age,
        password,
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save your profile right now.'
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-6 sm:p-8 space-y-5">
        <div className="flex flex-col items-center text-center space-y-2">
          <Logo size={54} />
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E293B] dark:text-white">
            Set Up Your Profile
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            Expensio now supports personal profiles and password sign-in. Create your profile below to upgrade security.
          </p>
        </div>

        {/* Preservation reassurance banner */}
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/70 p-3.5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 size={15} className="shrink-0" />
            <span>Your existing data is completely safe</span>
          </div>
          <p className="text-xs text-emerald-900/80 dark:text-emerald-200/80 leading-relaxed tabular-nums">
            We will preserve your{' '}
            <strong>
              {existingExpenseCount} {existingExpenseCount === 1 ? 'expense' : 'expenses'}
            </strong>
            ,{' '}
            <strong>
              {existingCategoryCount} {existingCategoryCount === 1 ? 'category' : 'categories'}
            </strong>
            , receipts, charts, and your existing {existingPinLength}-digit quick-unlock PIN.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="migrate-full-name"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Full Name *
            </label>
            <input
              id="migrate-full-name"
              type="text"
              autoComplete="name"
              maxLength={100}
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
              }}
              placeholder="Enter your full name"
              aria-invalid={Boolean(errors.fullName) || undefined}
              className={`w-full min-h-[46px] px-3.5 rounded-xl border bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white placeholder:text-slate-400 ${
                errors.fullName
                  ? 'border-[#EF4444]'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            />
            {errors.fullName && (
              <p role="alert" className="text-xs font-medium text-[#EF4444]">
                {errors.fullName}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="migrate-age"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Age *
            </label>
            <input
              id="migrate-age"
              type="text"
              inputMode="numeric"
              maxLength={3}
              value={age}
              onChange={(e) => {
                setAge(e.target.value);
                if (errors.age) setErrors((prev) => ({ ...prev, age: undefined }));
              }}
              placeholder="Enter your age"
              aria-invalid={Boolean(errors.age) || undefined}
              className={`w-full min-h-[46px] px-3.5 rounded-xl border bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white placeholder:text-slate-400 tabular-nums ${
                errors.age
                  ? 'border-[#EF4444]'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            />
            {errors.age && (
              <p role="alert" className="text-xs font-medium text-[#EF4444]">
                {errors.age}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="migrate-password"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Create Password (min 8 characters) *
            </label>
            <PasswordInput
              id="migrate-password"
              value={password}
              onChange={(val) => {
                setPassword(val);
                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder="Create a strong password"
              hasError={Boolean(errors.password)}
            />
            {errors.password && (
              <p role="alert" className="text-xs font-medium text-[#EF4444]">
                {errors.password}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="migrate-confirm-password"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Confirm Password *
            </label>
            <PasswordInput
              id="migrate-confirm-password"
              value={confirmPassword}
              onChange={(val) => {
                setConfirmPassword(val);
                if (errors.confirmPassword) {
                  setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }
              }}
              placeholder="Re-enter your password"
              hasError={Boolean(errors.confirmPassword)}
            />
            {errors.confirmPassword && (
              <p role="alert" className="text-xs font-medium text-[#EF4444]">
                {errors.confirmPassword}
              </p>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 p-3 text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
            <ShieldCheck size={15} className="text-[#10B981] shrink-0 mt-0.5" />
            <span>
              Your profile and password stay encrypted locally on this device and do not automatically synchronize across devices.
            </span>
          </div>

          {submitError && (
            <p
              role="alert"
              className="text-xs font-medium text-[#EF4444] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl px-3 py-2"
            >
              {submitError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl bg-[#10B981] hover:bg-emerald-600 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {submitting ? 'Upgrading Security...' : 'Save Profile & Continue'}
            {!submitting && <ArrowRight size={18} />}
          </button>
        </form>

        <button
          type="button"
          onClick={onLockNow}
          className="w-full min-h-[38px] text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#1E293B] dark:hover:text-white flex items-center justify-center gap-1.5 transition-colors"
        >
          <Lock size={13} />
          Lock App
        </button>
      </div>
    </div>
  );
};
