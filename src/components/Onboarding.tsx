import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
  UserRound,
} from 'lucide-react';
import { SUPPORTED_CURRENCIES, ThemeMode } from '../types';
import { ProfileFieldErrors, validateProfilePasswordFields } from '../lib/validation';
import { Logo } from './Logo';
import { PasswordInput } from './PasswordInput';
import { PinPad } from './PinPad';

interface OnboardingProps {
  onComplete: (config: {
    fullName: string;
    age: number;
    password: string;
    currency: string;
    pin: string;
    theme: ThemeMode;
  }) => Promise<void>;
  onThemePreview: (theme: ThemeMode) => void;
}

type Step = 1 | 2 | 3 | 4 | 5 | 6;
const TOTAL_STEPS = 6;

export const Onboarding: React.FC<OnboardingProps> = ({
  onComplete,
  onThemePreview,
}) => {
  const [step, setStep] = useState<Step>(1);

  // Profile & password state (no predefined personal info)
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileErrors, setProfileErrors] = useState<ProfileFieldErrors>({});

  // Preferences & PIN state
  const [currency, setCurrency] = useState('INR');
  const [pinLength, setPinLength] = useState<4 | 6>(4);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>('system');
  const [submitting, setSubmitting] = useState(false);

  const handleProfileNext = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateProfilePasswordFields({
      fullName,
      age,
      password,
      confirmPassword,
    });
    setProfileErrors(res.errors);
    if (!res.ok) return;
    setStep(3);
  };

  const handlePinComplete = (value: string) => {
    setPinError(null);
    setPin(value);
    setConfirmPin('');
    setStep(5);
  };

  const handleConfirmComplete = (value: string) => {
    if (value !== pin) {
      setPinError('PINs do not match. Please try again.');
      setTimeout(() => setConfirmPin(''), 350);
      return;
    }
    setPinError(null);
    setConfirmPin(value);
    setStep(6);
  };

  const handleThemeSelect = (next: ThemeMode) => {
    setTheme(next);
    onThemePreview(next);
  };

  const handleFinish = async () => {
    if (submitting) return;
    const validated = validateProfilePasswordFields({
      fullName,
      age,
      password,
      confirmPassword,
    });
    if (!validated.ok || !validated.fullName || !validated.age) {
      setProfileErrors(validated.errors);
      setStep(2);
      return;
    }

    setSubmitting(true);
    setPinError(null);
    try {
      await onComplete({
        fullName: validated.fullName,
        age: validated.age,
        password,
        currency,
        pin,
        theme,
      });
    } catch (err) {
      setPinError(
        err instanceof Error ? err.message : 'Unable to initialize secure storage.'
      );
      setSubmitting(false);
    }
  };

  const selectedCurrency = SUPPORTED_CURRENCIES.find((c) => c.code === currency);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-6 sm:p-8">
        {/* Progress bar */}
        <div className="flex items-center justify-between mb-6">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setPinError(null);
                if (step === 5) {
                  setConfirmPin('');
                  setPin('');
                  setStep(4);
                } else {
                  setStep((step - 1) as Step);
                }
              }}
              className="min-h-[40px] min-w-[40px] -ml-2 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Go back"
            >
              <ArrowLeft size={20} />
            </button>
          ) : (
            <div className="w-10" />
          )}

          <div
            className="flex items-center gap-1.5"
            aria-label={`Step ${step} of ${TOTAL_STEPS}`}
          >
            {[1, 2, 3, 4, 5, 6].map((s) => (
              <div
                key={s}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  s === step
                    ? 'w-6 bg-[#10B981]'
                    : s < step
                    ? 'w-2.5 bg-emerald-300 dark:bg-emerald-700'
                    : 'w-2.5 bg-slate-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>

          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums w-10 text-right">
            {step}/{TOTAL_STEPS}
          </span>
        </div>

        {/* Step 1: Welcome */}
        {step === 1 && (
          <div className="text-center space-y-6">
            <div className="flex justify-center pt-2">
              <Logo size={68} />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1E293B] dark:text-white text-balance">
                Welcome to Expensio
              </h1>
              <p className="text-sm font-medium text-[#10B981]">
                Track Smarter. Spend Better.
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed pt-2">
                A private, offline-first expense tracker with a local profile, password sign-in, and quick PIN unlock. No cloud account required, no bank connections, and zero sample records.
              </p>
            </div>

            <div className="text-left rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-4 space-y-2.5">
              <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <UserRound size={16} className="text-[#10B981] shrink-0 mt-0.5" />
                <span>
                  Local-only profile protected by your password and quick-unlock PIN. Does not sync across devices.
                </span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <ShieldCheck size={16} className="text-[#10B981] shrink-0 mt-0.5" />
                <span>
                  Expenses, categories, receipts, and profile info stay encrypted locally on this device.
                </span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                <Check size={16} className="text-[#10B981] shrink-0 mt-0.5" />
                <span>
                  Starts completely empty — create only the categories and expenses you choose.
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full min-h-[48px] rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
            >
              Get Started
              <ArrowRight size={18} />
            </button>
          </div>
        )}

        {/* Step 2: Create Profile & Password */}
        {step === 2 && (
          <form onSubmit={handleProfileNext} className="space-y-4" noValidate>
            <div className="text-center space-y-1.5 pb-1">
              <h1 className="text-xl font-bold text-[#1E293B] dark:text-white">
                Create Your Profile
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Set your name, age, and password for signing in and protecting security settings.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="onb-full-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Full Name *
              </label>
              <input
                id="onb-full-name"
                type="text"
                autoComplete="name"
                maxLength={100}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (profileErrors.fullName) {
                    setProfileErrors((prev) => ({ ...prev, fullName: undefined }));
                  }
                }}
                placeholder="Enter your name"
                aria-invalid={Boolean(profileErrors.fullName) || undefined}
                className={`w-full min-h-[46px] px-3.5 rounded-xl border bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white placeholder:text-slate-400 transition-colors ${
                  profileErrors.fullName
                    ? 'border-[#EF4444]'
                    : 'border-slate-200 dark:border-slate-700 focus:border-[#10B981]'
                }`}
              />
              {profileErrors.fullName && (
                <p role="alert" className="text-xs font-medium text-[#EF4444]">
                  {profileErrors.fullName}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="onb-age"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Age *
              </label>
              <input
                id="onb-age"
                type="text"
                inputMode="numeric"
                maxLength={3}
                value={age}
                onChange={(e) => {
                  setAge(e.target.value);
                  if (profileErrors.age) {
                    setProfileErrors((prev) => ({ ...prev, age: undefined }));
                  }
                }}
                placeholder="Enter your age"
                aria-invalid={Boolean(profileErrors.age) || undefined}
                className={`w-full min-h-[46px] px-3.5 rounded-xl border bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white placeholder:text-slate-400 tabular-nums transition-colors ${
                  profileErrors.age
                    ? 'border-[#EF4444]'
                    : 'border-slate-200 dark:border-slate-700 focus:border-[#10B981]'
                }`}
              />
              {profileErrors.age && (
                <p role="alert" className="text-xs font-medium text-[#EF4444]">
                  {profileErrors.age}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="onb-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Password (min 8 characters) *
              </label>
              <PasswordInput
                id="onb-password"
                value={password}
                onChange={(val) => {
                  setPassword(val);
                  if (profileErrors.password) {
                    setProfileErrors((prev) => ({ ...prev, password: undefined }));
                  }
                }}
                placeholder="Create your password"
                hasError={Boolean(profileErrors.password)}
              />
              {profileErrors.password && (
                <p role="alert" className="text-xs font-medium text-[#EF4444]">
                  {profileErrors.password}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="onb-confirm-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Confirm Password *
              </label>
              <PasswordInput
                id="onb-confirm-password"
                value={confirmPassword}
                onChange={(val) => {
                  setConfirmPassword(val);
                  if (profileErrors.confirmPassword) {
                    setProfileErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                  }
                }}
                placeholder="Re-enter your password"
                hasError={Boolean(profileErrors.confirmPassword)}
              />
              {profileErrors.confirmPassword && (
                <p role="alert" className="text-xs font-medium text-[#EF4444]">
                  {profileErrors.confirmPassword}
                </p>
              )}
            </div>

            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 leading-relaxed pt-0.5">
              Local-only profile: data stays encrypted on this device and does not automatically sync across devices.
            </p>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              Continue
              <ArrowRight size={18} />
            </button>
          </form>
        )}

        {/* Step 3: Currency */}
        {step === 3 && (
          <div className="space-y-5">
            <div className="text-center space-y-1.5">
              <h1 className="text-xl font-bold text-[#1E293B] dark:text-white">
                Select Your Currency
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Choose the default currency for tracking and totals. You can change this later in Settings.
              </p>
            </div>

            <div className="max-h-[300px] overflow-y-auto space-y-1.5 pr-1">
              {SUPPORTED_CURRENCIES.map((curr) => {
                const active = curr.code === currency;
                return (
                  <button
                    key={curr.code}
                    type="button"
                    onClick={() => setCurrency(curr.code)}
                    className={`w-full min-h-[52px] px-4 rounded-xl flex items-center justify-between border transition-colors ${
                      active
                        ? 'border-[#10B981] bg-emerald-50 dark:bg-emerald-950/40 text-[#1E293B] dark:text-white'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-[#1E293B] dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-10 text-center font-semibold text-base tabular-nums text-[#10B981]">
                        {curr.symbol}
                      </span>
                      <div className="text-left">
                        <div className="text-sm font-medium">{curr.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {curr.code}
                        </div>
                      </div>
                    </div>
                    {active && <Check size={18} className="text-[#10B981]" />}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setStep(4)}
              className="w-full min-h-[48px] rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              Continue with {selectedCurrency?.symbol} {currency}
              <ArrowRight size={18} />
            </button>
          </div>
        )}

        {/* Step 4: Create PIN */}
        {step === 4 && (
          <div className="space-y-5 text-center">
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold text-[#1E293B] dark:text-white">
                Create a Custom PIN
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Use this PIN for quick unlocking after automatic or manual locking.
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {([4, 6] as const).map((len) => (
                <button
                  key={len}
                  type="button"
                  onClick={() => {
                    setPinLength(len);
                    setPin('');
                    setPinError(null);
                  }}
                  className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    pinLength === len
                      ? 'bg-white dark:bg-slate-900 text-[#1E293B] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {len}-Digit PIN
                </button>
              ))}
            </div>

            <PinPad
              value={pin}
              length={pinLength}
              onChange={(next) => {
                setPinError(null);
                setPin(next);
              }}
              onComplete={handlePinComplete}
              ariaLabel="Create PIN keypad"
            />

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Remember both your password and PIN. Because records are encrypted locally with no cloud account, forgotten credentials cannot be recovered.
            </p>
          </div>
        )}

        {/* Step 5: Confirm PIN */}
        {step === 5 && (
          <div className="space-y-5 text-center">
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold text-[#1E293B] dark:text-white">
                Confirm Your PIN
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Re-enter your {pinLength}-digit PIN to confirm it.
              </p>
            </div>

            {pinError && (
              <p
                role="alert"
                className="text-xs font-medium text-[#EF4444] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl px-3 py-2"
              >
                {pinError}
              </p>
            )}

            <PinPad
              value={confirmPin}
              length={pinLength}
              error={Boolean(pinError)}
              onChange={(next) => {
                setPinError(null);
                setConfirmPin(next);
              }}
              onComplete={handleConfirmComplete}
              ariaLabel="Confirm PIN keypad"
            />
          </div>
        )}

        {/* Step 6: Theme */}
        {step === 6 && (
          <div className="space-y-6">
            <div className="text-center space-y-1.5">
              <h1 className="text-xl font-bold text-[#1E293B] dark:text-white">
                Choose Your Theme
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Pick how Expensio looks. You can switch anytime from the header or Settings.
              </p>
            </div>

            <div className="space-y-2.5">
              {(
                [
                  { id: 'light', label: 'Light Mode', desc: 'Clean bright canvas for daylight clarity.', icon: Sun },
                  { id: 'dark', label: 'Dark Mode', desc: 'Deep midnight navy palette for low light.', icon: Moon },
                  { id: 'system', label: 'System Default', desc: 'Matches your device appearance automatically.', icon: Monitor },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleThemeSelect(opt.id)}
                    className={`w-full min-h-[64px] px-4 rounded-2xl flex items-center justify-between border transition-colors ${
                      active
                        ? 'border-[#10B981] bg-emerald-50 dark:bg-emerald-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-3 text-left">
                      <div
                        className={`h-10 w-10 rounded-xl flex items-center justify-center ${
                          active
                            ? 'bg-[#10B981] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <Icon size={18} />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-[#1E293B] dark:text-white">
                          {opt.label}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {opt.desc}
                        </div>
                      </div>
                    </div>
                    {active && <Check size={18} className="text-[#10B981]" />}
                  </button>
                );
              })}
            </div>

            {pinError && (
              <p
                role="alert"
                className="text-xs font-medium text-[#EF4444] bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-xl px-3 py-2"
              >
                {pinError}
              </p>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={handleFinish}
              className="w-full min-h-[48px] rounded-xl bg-[#10B981] hover:bg-emerald-600 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {submitting ? 'Securing Local Profile...' : 'Open Dashboard'}
              {!submitting && <ArrowRight size={18} />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
