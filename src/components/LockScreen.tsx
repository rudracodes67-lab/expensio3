import React, { useEffect, useState } from 'react';
import { AlertTriangle, KeyRound, Lock, LogIn, RotateCcw } from 'lucide-react';
import { Logo } from './Logo';
import { PasswordInput } from './PasswordInput';
import { PinPad } from './PinPad';

interface LockScreenProps {
  pinLength: 4 | 6;
  hasPassword: boolean;
  requirePasswordOnly: boolean; // True after full logout
  failedAttempts: number;
  lockoutUntil: number | null;
  pwFailedAttempts: number;
  pwLockoutUntil: number | null;
  verifying: boolean;
  errorMessage: string | null;
  onSubmitPin: (pin: string) => Promise<boolean>;
  onSubmitPassword: (password: string) => Promise<boolean>;
  onClearError: () => void;
  onResetAppData: () => Promise<void>;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  pinLength,
  hasPassword,
  requirePasswordOnly,
  failedAttempts,
  lockoutUntil,
  pwFailedAttempts,
  pwLockoutUntil,
  verifying,
  errorMessage,
  onSubmitPin,
  onSubmitPassword,
  onClearError,
  onResetAppData,
}) => {
  const [mode, setMode] = useState<'pin' | 'password'>(
    requirePasswordOnly && hasPassword ? 'password' : 'pin'
  );
  const [pin, setPin] = useState('');
  const [password, setPassword] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [showRecovery, setShowRecovery] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  useEffect(() => {
    if (requirePasswordOnly && hasPassword) {
      setMode('password');
    }
  }, [requirePasswordOnly, hasPassword]);

  const activeLockoutUntil = mode === 'password' ? pwLockoutUntil : lockoutUntil;
  const activeFailedAttempts = mode === 'password' ? pwFailedAttempts : failedAttempts;

  useEffect(() => {
    if (!activeLockoutUntil || activeLockoutUntil <= Date.now()) return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [activeLockoutUntil]);

  const remainingSec = activeLockoutUntil
    ? Math.max(0, Math.ceil((activeLockoutUntil - now) / 1000))
    : 0;
  const isLockedOut = remainingSec > 0;

  const handlePinComplete = async (value: string) => {
    if (isLockedOut || verifying) return;
    const ok = await onSubmitPin(value);
    if (!ok) {
      setTimeout(() => setPin(''), 300);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLockedOut || verifying || !password) return;
    const ok = await onSubmitPassword(password);
    if (!ok) {
      setPassword('');
    }
  };

  const switchMode = (next: 'pin' | 'password') => {
    if (next === 'pin' && requirePasswordOnly) return;
    setMode(next);
    setPin('');
    setPassword('');
    onClearError();
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-6 sm:p-8 text-center">
        <div className="flex justify-center mb-4">
          <Logo size={56} />
        </div>

        <h1 className="text-xl font-bold text-[#1E293B] dark:text-white">
          {mode === 'password'
            ? requirePasswordOnly
              ? 'Sign in to Expensio'
              : 'Password Sign-In'
            : 'Expensio Locked'}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {mode === 'password'
            ? requirePasswordOnly
              ? 'You logged out. Enter your password to decrypt and sign back in.'
              : 'Enter your password to decrypt and unlock your records.'
            : `Enter your ${pinLength}-digit PIN to quickly unlock your records.`}
        </p>

        {/* Status / error banner */}
        <div className="mt-4 min-h-[40px] flex items-center justify-center">
          {isLockedOut ? (
            <div
              role="alert"
              className="w-full flex items-center justify-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl px-3 py-2 tabular-nums"
            >
              <Lock size={14} />
              Too many attempts. Try again in {remainingSec}s.
            </div>
          ) : errorMessage ? (
            <div
              role="alert"
              className="w-full text-xs font-medium text-[#EF4444] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl px-3 py-2"
            >
              {errorMessage}
              {activeFailedAttempts > 0 && (
                <span className="ml-1 opacity-80">
                  ({activeFailedAttempts} {activeFailedAttempts === 1 ? 'attempt' : 'attempts'})
                </span>
              )}
            </div>
          ) : verifying ? (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {mode === 'password'
                ? 'Verifying password and decrypting...'
                : 'Verifying PIN and decrypting...'}
            </span>
          ) : null}
        </div>

        {/* Mode 1: PIN Pad */}
        {mode === 'pin' && (
          <div className="mt-3">
            <PinPad
              value={pin}
              length={pinLength}
              disabled={isLockedOut || verifying}
              error={Boolean(errorMessage) && !isLockedOut}
              onChange={setPin}
              onComplete={handlePinComplete}
              ariaLabel="Unlock PIN keypad"
            />
          </div>
        )}

        {/* Mode 2: Password Sign-In */}
        {mode === 'password' && (
          <form onSubmit={handlePasswordSubmit} className="mt-3 space-y-4 text-left" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="unlock-password-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Password
              </label>
              <PasswordInput
                id="unlock-password-input"
                value={password}
                onChange={(val) => {
                  setPassword(val);
                  if (errorMessage) onClearError();
                }}
                placeholder="Enter your password"
                autoComplete="current-password"
                disabled={isLockedOut || verifying}
                hasError={Boolean(errorMessage) && !isLockedOut}
              />
            </div>

            <button
              type="submit"
              disabled={isLockedOut || verifying || !password}
              className="w-full min-h-[48px] rounded-xl bg-[#10B981] hover:bg-emerald-600 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn size={17} />
              {verifying ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
        )}

        {/* Mode switch (only when NOT forced to password after full logout) */}
        {hasPassword && !requirePasswordOnly && (
          <button
            type="button"
            onClick={() => switchMode(mode === 'pin' ? 'password' : 'pin')}
            className="mt-5 w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 transition-colors"
          >
            {mode === 'pin' ? (
              <>
                <KeyRound size={14} />
                Sign in with Password instead
              </>
            ) : (
              <>
                <Lock size={14} />
                Use Quick PIN Unlock
              </>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowRecovery(true)}
          className="mt-4 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#1E293B] dark:hover:text-white underline underline-offset-4 transition-colors"
        >
          {mode === 'password' ? 'Forgot password?' : 'Forgot PIN?'}
        </button>
      </div>

      {/* Honest recovery explanation modal */}
      {showRecovery && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="recovery-title"
          onClick={() => {
            setShowRecovery(false);
            setConfirmText('');
          }}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-[#F59E0B]">
              <AlertTriangle size={20} />
              <h2
                id="recovery-title"
                className="text-base font-semibold text-[#1E293B] dark:text-white"
              >
                Credential Recovery Limitation
              </h2>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Expensio encrypts all local expenses, categories, receipts, and profile info using keys derived from your password and PIN. Because there is no cloud account or backdoor, forgotten credentials cannot be reset or recovered.
            </p>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Local-only profiles do not synchronize automatically across devices. If you saved a backup file earlier, you can erase this device&apos;s local data below, create a new profile, and restore your backup from Settings.
            </p>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label
                htmlFor="reset-confirm-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Type <strong>RESET</strong> to erase all local encrypted data:
              </label>
              <input
                id="reset-confirm-input"
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="RESET"
                className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white"
              />
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowRecovery(false);
                  setConfirmText('');
                }}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmText.trim().toUpperCase() !== 'RESET'}
                onClick={async () => {
                  await onResetAppData();
                  setShowRecovery(false);
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#EF4444] hover:bg-red-600 disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-center gap-1.5"
              >
                <RotateCcw size={15} />
                Erase & Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
