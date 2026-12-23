import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarRange,
  Home,
  Lock,
  LogOut,
  Plus,
  Receipt,
  Settings,
  WifiOff,
} from 'lucide-react';
import {
  AppSettings,
  BackupPayload,
  Category,
  ChartPreferences,
  DEFAULT_APP_SETTINGS,
  DEFAULT_CHART_PREFERENCES,
  Expense,
  NavTab,
  PaymentMethod,
  ReceiptRecord,
  SecurityMeta,
  ThemeMode,
  UserProfile,
} from './types';
import {
  attachPasswordToSecurity,
  createAccountSecurity,
  getLockoutDurationMs,
  isWebCryptoAvailable,
  rotatePassword,
  rotatePin,
  verifyPasswordAndUnlock,
  verifyPinAndUnlock,
} from './lib/crypto';
import {
  clearDataStoresOnly,
  deleteCategoryRecord,
  deleteExpenseRecord,
  deleteReceiptRecord,
  generateId,
  getSecurityMeta,
  getThemeHint,
  loadCategories,
  loadChartPreferences,
  loadExpenses,
  loadProfile,
  loadReceipt,
  loadSettings,
  saveBatchRecords,
  saveCategory,
  saveChartPreferences,
  saveExpense,
  saveProfile,
  saveReceipt,
  saveSecurityMeta,
  saveSettings,
  saveThemeHint,
  wipeEntireDatabase,
} from './lib/db';
import { DuplicateAudit } from './lib/backup';
import { useTheme } from './hooks/useTheme';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import { Logo } from './components/Logo';
import { Onboarding } from './components/Onboarding';
import { LockScreen } from './components/LockScreen';
import { ProfileMigrationScreen } from './components/ProfileMigrationScreen';
import { InstallModal } from './components/InstallModal';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { ExpenseDetailModal } from './components/ExpenseDetailModal';
import { DashboardView } from './components/DashboardView';
import { ExpensesView } from './components/ExpensesView';
import { MonthlyTrackerView } from './components/MonthlyTrackerView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  { id: 'home', label: 'Home', shortLabel: 'Home', icon: Home },
  { id: 'expenses', label: 'Expenses', shortLabel: 'Expenses', icon: Receipt },
  { id: 'tracker', label: 'Monthly Tracker', shortLabel: 'Tracker', icon: CalendarRange },
  { id: 'reports', label: 'Reports', shortLabel: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];

export default function App() {
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [securityMeta, setSecurityMeta] = useState<SecurityMeta | null>(null);
  const [dek, setDek] = useState<CryptoKey | null>(null);

  const [themeHint, setThemeHint] = useState<ThemeMode>('system');
  const [settings, setSettings] = useState<AppSettings>({ ...DEFAULT_APP_SETTINGS });
  const [chartPreferences, setChartPreferences] = useState<ChartPreferences>({
    ...DEFAULT_CHART_PREFERENCES,
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editingReceipt, setEditingReceipt] = useState<ReceiptRecord | null>(null);
  const [viewingExpense, setViewingExpense] = useState<Expense | null>(null);
  const [viewingReceipt, setViewingReceipt] = useState<ReceiptRecord | null>(null);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [installStatusMsg, setInstallStatusMsg] = useState<string | null>(null);

  // Toast
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const activeTheme: ThemeMode = dek ? settings.theme : themeHint;
  const { isDark } = useTheme(activeTheme);
  const isOnline = useOnlineStatus();
  const pwa = usePWAInstall();

  // Initial load
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        if (!isWebCryptoAvailable()) {
          throw new Error('Secure Web Crypto API is unavailable in this browser context.');
        }
        const [hint, meta] = await Promise.all([getThemeHint(), getSecurityMeta()]);
        if (!mounted) return;
        setThemeHint(hint);
        setSecurityMeta(meta);
      } catch (err) {
        if (!mounted) return;
        setBootError(err instanceof Error ? err.message : 'Unable to open local storage.');
      } finally {
        if (mounted) setBooting(false);
      }
    };
    init();
    return () => {
      mounted = false;
    };
  }, []);

  const hydrateUnlockedState = useCallback(async (key: CryptoKey) => {
    const [loadedSettings, loadedPrefs, loadedCats, loadedExps, loadedProfile] =
      await Promise.all([
        loadSettings(key),
        loadChartPreferences(key),
        loadCategories(key),
        loadExpenses(key),
        loadProfile(key),
      ]);
    setSettings(loadedSettings);
    setThemeHint(loadedSettings.theme);
    setChartPreferences(loadedPrefs);
    setCategories(loadedCats);
    setExpenses(loadedExps);
    setProfile(loadedProfile);
  }, []);

  const clearSessionMemory = useCallback(() => {
    setDek(null);
    setFormOpen(false);
    setEditingExpense(null);
    setEditingReceipt(null);
    setViewingExpense(null);
    setViewingReceipt(null);
    setLockError(null);
    // Clear sensitive decrypted records & profile from memory
    setExpenses([]);
    setCategories([]);
    setProfile(null);
  }, []);

  const lockNow = useCallback(() => {
    clearSessionMemory();
  }, [clearSessionMemory]);

  const handleLogOut = useCallback(async () => {
    if (securityMeta) {
      const updated: SecurityMeta = {
        ...securityMeta,
        signedOut: true,
        updatedAt: new Date().toISOString(),
      };
      await saveSecurityMeta(updated);
      setSecurityMeta(updated);
    }
    clearSessionMemory();
    setActiveTab('home');
  }, [securityMeta, clearSessionMemory]);

  // Auto-lock timer & tab visibility
  useEffect(() => {
    if (!dek) return;
    let timer: number | null = null;

    const resetTimer = () => {
      if (timer) window.clearTimeout(timer);
      if (settings.autoLockMinutes > 0) {
        timer = window.setTimeout(() => {
          lockNow();
        }, settings.autoLockMinutes * 60_000);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && settings.autoLockMinutes === 0) {
        lockNow();
      }
    };

    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    document.addEventListener('visibilitychange', onVisibilityChange);
    resetTimer();

    return () => {
      if (timer) window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [dek, settings.autoLockMinutes, lockNow]);

  // Handlers
  const handleCompleteOnboarding = async (config: {
    fullName: string;
    age: number;
    password: string;
    currency: string;
    pin: string;
    theme: ThemeMode;
  }) => {
    const now = new Date().toISOString();
    const { meta, dek: newDek } = await createAccountSecurity(config.password, config.pin);
    const initialSettings: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      currency: config.currency,
      theme: config.theme,
    };
    const initialProfile: UserProfile = {
      fullName: config.fullName,
      age: config.age,
      createdAt: now,
      updatedAt: now,
    };
    await saveSecurityMeta(meta);
    await saveProfile(initialProfile, newDek);
    await saveSettings(initialSettings, newDek);
    await saveChartPreferences({ ...DEFAULT_CHART_PREFERENCES }, newDek);

    setSecurityMeta(meta);
    setProfile(initialProfile);
    setSettings(initialSettings);
    setThemeHint(config.theme);
    setChartPreferences({ ...DEFAULT_CHART_PREFERENCES });
    setCategories([]);
    setExpenses([]);
    setDek(newDek);
    setActiveTab('home');
    notify(`Welcome to Expensio, ${initialProfile.fullName}. Local encryption is active.`);
  };

  const handleCompleteMigration = async (data: {
    fullName: string;
    age: number;
    password: string;
  }) => {
    if (!securityMeta || !dek) {
      throw new Error('Unlock your app first before creating your profile.');
    }
    const now = new Date().toISOString();
    const newProfile: UserProfile = {
      fullName: data.fullName,
      age: data.age,
      createdAt: now,
      updatedAt: now,
    };
    // Wrap the EXISTING DEK so all expenses, categories, receipts, charts, and PIN stay intact!
    const upgradedMeta = await attachPasswordToSecurity(securityMeta, dek, data.password);
    await saveProfile(newProfile, dek);
    await saveSecurityMeta(upgradedMeta);
    setProfile(newProfile);
    setSecurityMeta(upgradedMeta);
    notify('Profile created and password added. All existing data preserved.');
  };

  const handleUnlockPin = async (pin: string): Promise<boolean> => {
    if (!securityMeta) return false;
    if (securityMeta.signedOut && securityMeta.hasPassword) {
      setLockError('Please sign in with your password after logging out.');
      return false;
    }
    setVerifyingPin(true);
    setLockError(null);
    try {
      const unlockedKey = await verifyPinAndUnlock(securityMeta, pin);
      if (!unlockedKey) {
        const failed = securityMeta.failedAttempts + 1;
        const lockMs = getLockoutDurationMs(failed);
        const updatedMeta: SecurityMeta = {
          ...securityMeta,
          failedAttempts: failed,
          lockoutUntil: lockMs > 0 ? Date.now() + lockMs : null,
          updatedAt: new Date().toISOString(),
        };
        await saveSecurityMeta(updatedMeta);
        setSecurityMeta(updatedMeta);
        setLockError('Incorrect PIN. Please try again.');
        return false;
      }

      const resetMeta: SecurityMeta = {
        ...securityMeta,
        failedAttempts: 0,
        lockoutUntil: null,
        signedOut: false,
        updatedAt: new Date().toISOString(),
      };
      await saveSecurityMeta(resetMeta);
      setSecurityMeta(resetMeta);
      await hydrateUnlockedState(unlockedKey);
      setDek(unlockedKey);
      return true;
    } finally {
      setVerifyingPin(false);
    }
  };

  const handleUnlockPassword = async (password: string): Promise<boolean> => {
    if (!securityMeta) return false;
    setVerifyingPin(true);
    setLockError(null);
    try {
      const now = Date.now();
      if (securityMeta.pwLockoutUntil && securityMeta.pwLockoutUntil > now) {
        const secs = Math.ceil((securityMeta.pwLockoutUntil - now) / 1000);
        setLockError(`Too many attempts. Try again in ${secs}s.`);
        return false;
      }
      const unlockedKey = await verifyPasswordAndUnlock(securityMeta, password);
      if (!unlockedKey) {
        const failed = (securityMeta.pwFailedAttempts ?? 0) + 1;
        const lockMs = getLockoutDurationMs(failed);
        const updatedMeta: SecurityMeta = {
          ...securityMeta,
          pwFailedAttempts: failed,
          pwLockoutUntil: lockMs > 0 ? Date.now() + lockMs : null,
          updatedAt: new Date().toISOString(),
        };
        await saveSecurityMeta(updatedMeta);
        setSecurityMeta(updatedMeta);
        setLockError('Incorrect password. Please try again.');
        return false;
      }

      const resetMeta: SecurityMeta = {
        ...securityMeta,
        pwFailedAttempts: 0,
        pwLockoutUntil: null,
        failedAttempts: 0,
        lockoutUntil: null,
        signedOut: false,
        updatedAt: new Date().toISOString(),
      };
      await saveSecurityMeta(resetMeta);
      setSecurityMeta(resetMeta);
      await hydrateUnlockedState(unlockedKey);
      setDek(unlockedKey);
      return true;
    } finally {
      setVerifyingPin(false);
    }
  };

  const handleResetAllFromLock = async () => {
    await wipeEntireDatabase();
    clearSessionMemory();
    setSecurityMeta(null);
    setSettings({ ...DEFAULT_APP_SETTINGS });
    setChartPreferences({ ...DEFAULT_CHART_PREFERENCES });
    setThemeHint('system');
  };

  const handleUpdateSettings = async (next: AppSettings) => {
    if (!dek) return;
    setSettings(next);
    setThemeHint(next.theme);
    await saveSettings(next, dek);
  };

  const handleUpdateChartPreferences = async (next: ChartPreferences) => {
    if (!dek) return;
    setChartPreferences(next);
    await saveChartPreferences(next, dek);
  };

  const handleSaveCategory = async (data: {
    id?: string;
    name: string;
    icon: string;
    color: string;
    archived?: boolean;
  }): Promise<Category> => {
    if (!dek) throw new Error('App is locked.');
    const now = new Date().toISOString();
    const existing = data.id ? categories.find((c) => c.id === data.id) : undefined;
    const cat: Category = existing
      ? {
          ...existing,
          name: data.name,
          icon: data.icon,
          color: data.color,
          archived: data.archived ?? existing.archived,
          updatedAt: now,
        }
      : {
          id: generateId('cat'),
          name: data.name,
          icon: data.icon,
          color: data.color,
          archived: data.archived ?? false,
          createdAt: now,
          updatedAt: now,
        };
    await saveCategory(cat, dek);
    setCategories((prev) => {
      const next = existing
        ? prev.map((c) => (c.id === cat.id ? cat : c))
        : [...prev, cat];
      return next.sort((a, b) => a.name.localeCompare(b.name));
    });
    notify(existing ? `Category "${cat.name}" updated.` : `Category "${cat.name}" created.`);
    return cat;
  };

  const handleDeleteCategory = async (id: string) => {
    const used = expenses.some((e) => e.categoryId === id);
    if (used) {
      notify('Archive categories that have expenses so history stays intact.', 'error');
      return;
    }
    await deleteCategoryRecord(id);
    setCategories((prev) => prev.filter((c) => c.id !== id));
    notify('Unused category deleted.');
  };

  const handleOpenAddExpense = () => {
    setEditingExpense(null);
    setEditingReceipt(null);
    setFormOpen(true);
  };

  const handleOpenEditExpense = async (expense: Expense) => {
    setEditingExpense(expense);
    if (expense.receiptId && dek) {
      try {
        const rec = await loadReceipt(expense.receiptId, dek);
        setEditingReceipt(rec);
      } catch {
        setEditingReceipt(null);
      }
    } else {
      setEditingReceipt(null);
    }
    setFormOpen(true);
  };

  const handleOpenViewExpense = async (expense: Expense) => {
    setViewingExpense(expense);
    if (expense.receiptId && dek) {
      try {
        const rec = await loadReceipt(expense.receiptId, dek);
        setViewingReceipt(rec);
      } catch {
        setViewingReceipt(null);
      }
    } else {
      setViewingReceipt(null);
    }
  };

  const handleSaveExpense = async (expenseData: {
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
  }) => {
    if (!dek) throw new Error('App is locked.');
    const now = new Date().toISOString();
    const existing = expenseData.id
      ? expenses.find((e) => e.id === expenseData.id)
      : undefined;

    let receiptId = existing?.receiptId;
    if (expenseData.receiptAction?.type === 'replace') {
      if (existing?.receiptId && existing.receiptId !== expenseData.receiptAction.receipt.id) {
        await deleteReceiptRecord(existing.receiptId);
      }
      await saveReceipt(expenseData.receiptAction.receipt, dek);
      receiptId = expenseData.receiptAction.receipt.id;
    } else if (expenseData.receiptAction?.type === 'remove') {
      if (existing?.receiptId) {
        await deleteReceiptRecord(existing.receiptId);
      }
      receiptId = undefined;
    }

    const record: Expense = {
      id: existing?.id ?? generateId('exp'),
      amountMinor: expenseData.amountMinor,
      currency: expenseData.currency,
      categoryId: expenseData.categoryId,
      date: expenseData.date,
      title: expenseData.title,
      description: expenseData.description,
      paymentMethod: expenseData.paymentMethod,
      receiptId,
      notes: expenseData.notes,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    await saveExpense(record, dek);
    setExpenses((prev) => {
      const next = existing
        ? prev.map((e) => (e.id === record.id ? record : e))
        : [record, ...prev];
      return next.sort((a, b) =>
        a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)
      );
    });
    notify(existing ? 'Expense updated.' : 'Expense added.');
  };

  const handleDuplicateExpense = async (expense: Expense) => {
    if (!dek) return;
    const now = new Date().toISOString();
    const copy: Expense = {
      ...expense,
      id: generateId('exp'),
      receiptId: undefined,
      createdAt: now,
      updatedAt: now,
    };
    await saveExpense(copy, dek);
    setExpenses((prev) =>
      [copy, ...prev].sort((a, b) =>
        a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)
      )
    );
    notify('Expense duplicated.');
  };

  const handleDeleteExpense = async (expense: Expense) => {
    await deleteExpenseRecord(expense.id);
    if (expense.receiptId) {
      await deleteReceiptRecord(expense.receiptId);
    }
    setExpenses((prev) => prev.filter((e) => e.id !== expense.id));
    notify('Expense deleted.');
  };

  const handleVerifyPasswordWithLimit = async (
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!securityMeta) return { ok: false, error: 'Security metadata unavailable.' };
    const now = Date.now();
    if (securityMeta.pwLockoutUntil && securityMeta.pwLockoutUntil > now) {
      const secs = Math.ceil((securityMeta.pwLockoutUntil - now) / 1000);
      return { ok: false, error: `Too many failed attempts. Try again in ${secs}s.` };
    }
    const unlocked = await verifyPasswordAndUnlock(securityMeta, password);
    if (!unlocked) {
      const failed = (securityMeta.pwFailedAttempts ?? 0) + 1;
      const lockMs = getLockoutDurationMs(failed);
      const updatedMeta: SecurityMeta = {
        ...securityMeta,
        pwFailedAttempts: failed,
        pwLockoutUntil: lockMs > 0 ? Date.now() + lockMs : null,
        updatedAt: new Date().toISOString(),
      };
      await saveSecurityMeta(updatedMeta);
      setSecurityMeta(updatedMeta);
      if (lockMs > 0) {
        return {
          ok: false,
          error: `Incorrect password. Locked for ${Math.ceil(lockMs / 1000)}s.`,
        };
      }
      return {
        ok: false,
        error: `Incorrect password. (${failed} ${failed === 1 ? 'attempt' : 'attempts'})`,
      };
    }

    if ((securityMeta.pwFailedAttempts ?? 0) > 0 || securityMeta.pwLockoutUntil) {
      const resetMeta: SecurityMeta = {
        ...securityMeta,
        pwFailedAttempts: 0,
        pwLockoutUntil: null,
        updatedAt: new Date().toISOString(),
      };
      await saveSecurityMeta(resetMeta);
      setSecurityMeta(resetMeta);
    }
    return { ok: true };
  };

  const handleUpdateProfile = async (data: { fullName: string; age: number }) => {
    if (!dek) return;
    const now = new Date().toISOString();
    const updated: UserProfile = {
      fullName: data.fullName,
      age: data.age,
      createdAt: profile?.createdAt ?? now,
      updatedAt: now,
    };
    await saveProfile(updated, dek);
    setProfile(updated);
    notify('Profile updated.');
  };

  const handleChangePassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!securityMeta || !dek) return { ok: false, error: 'App is locked.' };
    const auth = await handleVerifyPasswordWithLimit(currentPassword);
    if (!auth.ok) return auth;
    const rotated = await rotatePassword(securityMeta, dek, newPassword);
    await saveSecurityMeta(rotated);
    setSecurityMeta(rotated);
    return { ok: true };
  };

  const handleChangePinWithPassword = async (
    currentPassword: string,
    newPin: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!securityMeta || !dek) return { ok: false, error: 'App is locked.' };
    const auth = await handleVerifyPasswordWithLimit(currentPassword);
    if (!auth.ok) return auth;
    const rotated = await rotatePin(
      {
        ...securityMeta,
        pwFailedAttempts: 0,
        pwLockoutUntil: null,
      },
      dek,
      newPin
    );
    await saveSecurityMeta(rotated);
    setSecurityMeta(rotated);
    return { ok: true };
  };

  const handleRestoreBackup = async (
    payload: BackupPayload,
    mode: 'merge' | 'replace',
    audit: DuplicateAudit
  ) => {
    if (!dek) return;
    if (mode === 'replace') {
      await clearDataStoresOnly();
      await saveBatchRecords(
        payload.expenses,
        payload.categories,
        payload.receipts ?? [],
        dek
      );
      await saveSettings(payload.settings, dek);
      await saveChartPreferences(payload.chartPreferences, dek);
      await hydrateUnlockedState(dek);
      notify(`Restored ${payload.expenses.length} expenses and preferences.`);
    } else {
      await saveBatchRecords(
        audit.newExpenses,
        audit.newCategories,
        audit.newReceipts,
        dek
      );
      await hydrateUnlockedState(dek);
      notify(
        `Merged ${audit.newExpenses.length} new expenses (${audit.duplicateExpenseIds.length} duplicates skipped).`
      );
    }
  };

  const handleDeleteAllData = async (
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!securityMeta) return { ok: false, error: 'Security metadata unavailable.' };
    const auth = await handleVerifyPasswordWithLimit(password);
    if (!auth.ok) return auth;
    await handleResetAllFromLock();
    notify('All local data erased.');
    return { ok: true };
  };

  const handleOpenInstall = async () => {
    setInstallStatusMsg(null);
    if (pwa.canPrompt) {
      const outcome = await pwa.triggerInstall();
      if (outcome === 'accepted') {
        notify('Expensio installation accepted by your browser.');
      } else if (outcome === 'dismissed') {
        setInstallStatusMsg('Installation was cancelled. You can install Expensio anytime from here.');
        setInstallModalOpen(true);
      }
      return;
    }
    setInstallModalOpen(true);
  };

  const handleToggleTheme = () => {
    const next: ThemeMode = isDark ? 'light' : 'dark';
    handleUpdateSettings({ ...settings, theme: next });
  };

  // --- Boot & Auth Gates ---
  if (booting) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] flex flex-col items-center justify-center gap-3">
        <Logo size={48} />
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          Loading Expensio...
        </p>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] flex items-center justify-center p-6">
        <div className="max-w-sm w-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-3">
          <Logo size={48} className="mx-auto" />
          <h1 className="text-lg font-bold text-[#1E293B] dark:text-white">
            Storage Unavailable
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {bootError}
          </p>
        </div>
      </div>
    );
  }

  if (!securityMeta || !securityMeta.onboarded) {
    return (
      <Onboarding
        onComplete={handleCompleteOnboarding}
        onThemePreview={(t) => {
          setThemeHint(t);
          saveThemeHint(t).catch(() => {});
        }}
      />
    );
  }

  if (!dek) {
    return (
      <LockScreen
        pinLength={securityMeta.pinLength}
        hasPassword={Boolean(securityMeta.hasPassword)}
        requirePasswordOnly={Boolean(securityMeta.signedOut && securityMeta.hasPassword)}
        failedAttempts={securityMeta.failedAttempts}
        lockoutUntil={securityMeta.lockoutUntil}
        pwFailedAttempts={securityMeta.pwFailedAttempts ?? 0}
        pwLockoutUntil={securityMeta.pwLockoutUntil ?? null}
        verifying={verifyingPin}
        errorMessage={lockError}
        onSubmitPin={handleUnlockPin}
        onSubmitPassword={handleUnlockPassword}
        onClearError={() => setLockError(null)}
        onResetAppData={handleResetAllFromLock}
      />
    );
  }

  // Non-destructive upgrade screen for existing users with legacy PIN-only accounts
  if (!securityMeta.profileCreated || !securityMeta.hasPassword || !profile) {
    return (
      <ProfileMigrationScreen
        existingExpenseCount={expenses.length}
        existingCategoryCount={categories.length}
        existingPinLength={securityMeta.pinLength}
        onComplete={handleCompleteMigration}
        onLockNow={lockNow}
      />
    );
  }

  // --- Main Authenticated App Shell ---
  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-[#1E293B] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[264px] lg:fixed lg:inset-y-0 lg:left-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 p-5 z-30">
        <div className="flex items-center gap-3 px-2 mb-8">
          <Logo size={38} className="shrink-0" />
          <div className="min-w-0">
            <div className="text-lg font-bold tracking-tight text-[#1E293B] dark:text-white leading-none">
              Expensio
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 whitespace-nowrap">
              Track Smarter. Spend Better.
            </div>
          </div>
        </div>

        <nav className="space-y-1 flex-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-[#1E293B] dark:hover:text-white'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={19} className={active ? 'text-[#10B981]' : ''} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 pt-4 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={handleOpenAddExpense}
            className="w-full min-h-[46px] rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Plus size={18} />
            Add Expense
          </button>
          <button
            type="button"
            onClick={lockNow}
            className="w-full min-h-[38px] rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 transition-colors"
          >
            <Lock size={14} />
            Lock Now
          </button>
          <button
            type="button"
            onClick={handleLogOut}
            className="w-full min-h-[38px] rounded-xl text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 transition-colors"
          >
            <LogOut size={14} />
            Log Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-[264px] w-full min-w-0">
        {!isOnline && (
          <div className="bg-amber-500 text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-2">
            <WifiOff size={14} />
            Offline mode — changes are encrypted and saved locally on this device.
          </div>
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 lg:pb-10">
          {activeTab === 'home' && (
            <DashboardView
              profile={profile}
              expenses={expenses}
              categories={categories}
              settings={settings}
              chartPreferences={chartPreferences}
              isDark={isDark}
              isInstalled={pwa.isInstalled}
              onToggleTheme={handleToggleTheme}
              onLockNow={lockNow}
              onOpenInstall={handleOpenInstall}
              onAddExpense={handleOpenAddExpense}
              onEditExpense={handleOpenEditExpense}
              onViewExpense={handleOpenViewExpense}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'expenses' && (
            <ExpensesView
              expenses={expenses}
              categories={categories}
              settings={settings}
              onAddExpense={handleOpenAddExpense}
              onEditExpense={handleOpenEditExpense}
              onViewExpense={handleOpenViewExpense}
              onDeleteExpense={handleDeleteExpense}
            />
          )}

          {activeTab === 'tracker' && (
            <MonthlyTrackerView
              expenses={expenses}
              categories={categories}
              settings={settings}
              chartPreferences={chartPreferences}
              onAddExpense={handleOpenAddExpense}
              onEditExpense={handleOpenEditExpense}
              onViewExpense={handleOpenViewExpense}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              expenses={expenses}
              categories={categories}
              settings={settings}
              chartPreferences={chartPreferences}
              isDark={isDark}
              onAddExpense={handleOpenAddExpense}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              profile={profile}
              settings={settings}
              chartPreferences={chartPreferences}
              securityMeta={securityMeta}
              categories={categories}
              expenses={expenses}
              dek={dek}
              onUpdateProfile={handleUpdateProfile}
              onUpdateSettings={handleUpdateSettings}
              onUpdateChartPreferences={handleUpdateChartPreferences}
              onSaveCategory={async (data) => {
                await handleSaveCategory(data);
              }}
              onDeleteCategory={handleDeleteCategory}
              onVerifyPassword={handleVerifyPasswordWithLimit}
              onChangePassword={handleChangePassword}
              onChangePinWithPassword={handleChangePinWithPassword}
              onLockNow={lockNow}
              onLogOut={handleLogOut}
              onRestoreBackup={handleRestoreBackup}
              onDeleteAllData={handleDeleteAllData}
              onNotify={notify}
            />
          )}
        </div>
      </main>

      {/* Floating Add Expense Button (mobile & tablet; desktop uses sidebar button) */}
      <button
        type="button"
        onClick={handleOpenAddExpense}
        aria-label="Add Expense"
        className="lg:hidden fixed right-4 bottom-20 z-30 h-14 w-14 rounded-2xl bg-[#10B981] hover:bg-emerald-600 text-white shadow-lg shadow-emerald-600/25 flex items-center justify-center active:scale-95 transition-all"
      >
        <Plus size={26} />
      </button>

      {/* Mobile Bottom Navigation Bar (5 tabs, compact height under 15% mobile cap) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-[#10B981]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={20} />
                <span className="text-[10px] font-medium whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <ExpenseFormModal
        open={formOpen}
        editingExpense={editingExpense}
        categories={categories}
        currency={settings.currency}
        initialReceipt={editingReceipt}
        onQuickAddCategory={handleSaveCategory}
        onSave={handleSaveExpense}
        onClose={() => {
          setFormOpen(false);
          setEditingExpense(null);
          setEditingReceipt(null);
        }}
      />

      <ExpenseDetailModal
        expense={viewingExpense}
        category={
          viewingExpense
            ? categories.find((c) => c.id === viewingExpense.categoryId)
            : undefined
        }
        receipt={viewingReceipt}
        dateFormat={settings.dateFormat}
        onEdit={handleOpenEditExpense}
        onDuplicate={handleDuplicateExpense}
        onDelete={handleDeleteExpense}
        onClose={() => {
          setViewingExpense(null);
          setViewingReceipt(null);
        }}
      />

      <InstallModal
        open={installModalOpen}
        canPrompt={pwa.canPrompt}
        isIOS={pwa.isIOS}
        isAndroid={pwa.isAndroid}
        isInstalled={pwa.isInstalled}
        statusMessage={installStatusMsg}
        onPromptInstall={async () => {
          const outcome = await pwa.triggerInstall();
          if (outcome === 'accepted') {
            setInstallModalOpen(false);
            notify('Expensio installation started.');
          } else {
            setInstallStatusMsg('Installation was cancelled.');
          }
        }}
        onClose={() => setInstallModalOpen(false)}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-xl text-xs sm:text-sm font-medium shadow-lg transition-all w-[calc(100%-2rem)] sm:w-auto max-w-md text-center ${
            toast.tone === 'error'
              ? 'bg-[#EF4444] text-white'
              : 'bg-[#0F172A] dark:bg-[#10B981] text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
