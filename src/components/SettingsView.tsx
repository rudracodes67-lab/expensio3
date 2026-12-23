import React, { useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  Database,
  Download,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Shield,
  Sliders,
  Sun,
  Tag,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import {
  AppSettings,
  AutoLockOption,
  BackupPayload,
  Category,
  CHART_CATALOG,
  ChartPreferences,
  ChartType,
  DateFormatOption,
  DEFAULT_CHART_COLORS,
  DEFAULT_CHART_PREFERENCES,
  EncryptedBackupEnvelope,
  Expense,
  ReportPeriod,
  SecurityMeta,
  SUPPORTED_CURRENCIES,
  ThemeMode,
  UserProfile,
  WeekStartDay,
} from '../types';
import { buildExpensesCsv } from '../lib/analytics';
import {
  auditBackupDuplicates,
  DuplicateAudit,
  isEncryptedEnvelope,
  validateBackupPayload,
} from '../lib/backup';
import { downloadBlobFile } from '../lib/chartExport';
import { decryptBackupEnvelope, encryptBackupPayload } from '../lib/crypto';
import { loadAllReceipts } from '../lib/db';
import { ChartPreviewCard } from './ChartPreviewCard';
import { CategoryManager } from './CategoryManager';
import { PasswordInput } from './PasswordInput';
import {
  validateAge,
  validateFullName,
  validatePassword,
  validatePasswordMatch,
} from '../lib/validation';

type SettingsSection =
  | 'profile'
  | 'charts'
  | 'appearance'
  | 'general'
  | 'security'
  | 'categories'
  | 'data';

interface SettingsViewProps {
  profile: UserProfile | null;
  settings: AppSettings;
  chartPreferences: ChartPreferences;
  securityMeta: SecurityMeta;
  categories: Category[];
  expenses: Expense[];
  dek: CryptoKey;
  onUpdateProfile: (data: { fullName: string; age: number }) => Promise<void>;
  onUpdateSettings: (next: AppSettings) => Promise<void>;
  onUpdateChartPreferences: (next: ChartPreferences) => Promise<void>;
  onSaveCategory: (data: {
    id?: string;
    name: string;
    icon: string;
    color: string;
    archived?: boolean;
  }) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onVerifyPassword: (password: string) => Promise<{ ok: boolean; error?: string }>;
  onChangePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onChangePinWithPassword: (
    currentPassword: string,
    newPin: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onLockNow: () => void;
  onLogOut: () => Promise<void>;
  onRestoreBackup: (
    payload: BackupPayload,
    mode: 'merge' | 'replace',
    audit: DuplicateAudit
  ) => Promise<void>;
  onDeleteAllData: (password: string) => Promise<{ ok: boolean; error?: string }>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  settings,
  chartPreferences,
  securityMeta,
  categories,
  expenses,
  dek,
  onUpdateProfile,
  onUpdateSettings,
  onUpdateChartPreferences,
  onSaveCategory,
  onDeleteCategory,
  onVerifyPassword,
  onChangePassword,
  onChangePinWithPassword,
  onLockNow,
  onLogOut,
  onRestoreBackup,
  onDeleteAllData,
  onNotify,
}) => {
  const [section, setSection] = useState<SettingsSection>('profile');

  // My Profile state
  const [editName, setEditName] = useState(profile?.fullName ?? '');
  const [editAge, setEditAge] = useState(profile ? String(profile.age) : '');
  const [profileErr, setProfileErr] = useState<{ fullName?: string; age?: string }>({});
  const [profileBusy, setProfileBusy] = useState(false);

  // Change Password state
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmNewPw, setConfirmNewPw] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwBusy, setPwBusy] = useState(false);

  // Change PIN state (requires current password authentication)
  const [pinAuthPassword, setPinAuthPassword] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [secError, setSecError] = useState<string | null>(null);
  const [secBusy, setSecBusy] = useState(false);

  // Security settings authentication gate (for auto-lock changes)
  const [securityUnlocked, setSecurityUnlocked] = useState(false);
  const [secGatePw, setSecGatePw] = useState('');
  const [secGateErr, setSecGateErr] = useState<string | null>(null);
  const [secGateBusy, setSecGateBusy] = useState(false);

  // Backup / Restore state
  const [encPassphrase, setEncPassphrase] = useState('');
  const [pendingEncrypted, setPendingEncrypted] = useState<EncryptedBackupEnvelope | null>(null);
  const [decryptPass, setDecryptPass] = useState('');
  const [pendingRestore, setPendingRestore] = useState<{
    payload: BackupPayload;
    audit: DuplicateAudit;
  } | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Delete all data state (requires password authentication)
  const [wipePassword, setWipePassword] = useState('');
  const [showWipeConfirm, setShowWipeConfirm] = useState(false);
  const [wipeError, setWipeError] = useState<string | null>(null);

  const tabs: Array<{ id: SettingsSection; label: string; icon: React.ComponentType<{ size?: number }> }> = [
    { id: 'profile', label: 'My Profile', icon: UserRound },
    { id: 'charts', label: 'Chart Preferences', icon: BarChart3 },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'general', label: 'General', icon: Sliders },
    { id: 'categories', label: 'Categories', icon: Tag },
    { id: 'security', label: 'Security', icon: Shield },
    { id: 'data', label: 'Data & Backup', icon: Database },
  ];

  const toggleEnabledChart = (type: ChartType) => {
    const exists = chartPreferences.enabledCharts.includes(type);
    if (exists && chartPreferences.enabledCharts.length <= 1) {
      onNotify('Keep at least one chart type enabled.', 'error');
      return;
    }
    const nextEnabled = exists
      ? chartPreferences.enabledCharts.filter((t) => t !== type)
      : [...chartPreferences.enabledCharts, type];

    const nextDashboard = nextEnabled.includes(chartPreferences.dashboardChart)
      ? chartPreferences.dashboardChart
      : nextEnabled[0];
    const nextReports = nextEnabled.includes(chartPreferences.reportsChart)
      ? chartPreferences.reportsChart
      : nextEnabled[0];

    onUpdateChartPreferences({
      ...chartPreferences,
      enabledCharts: nextEnabled,
      dashboardChart: nextDashboard,
      reportsChart: nextReports,
    });
  };

  const handleUpdateColor = (idx: number, hex: string) => {
    const nextColors = [...chartPreferences.colors];
    nextColors[idx] = hex;
    onUpdateChartPreferences({ ...chartPreferences, colors: nextColors });
  };

  const handleSaveProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameRes = validateFullName(editName);
    const ageRes = validateAge(editAge);
    const nextErrs: { fullName?: string; age?: string } = {};
    if (!nameRes.ok) nextErrs.fullName = nameRes.error;
    if (!ageRes.ok) nextErrs.age = ageRes.error;
    setProfileErr(nextErrs);
    if (!nameRes.ok || !ageRes.ok) return;

    setProfileBusy(true);
    try {
      await onUpdateProfile({ fullName: nameRes.value, age: ageRes.value });
      setEditName(nameRes.value);
      setEditAge(String(ageRes.value));
    } finally {
      setProfileBusy(false);
    }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (!curPw) {
      setPwError('Enter your current password.');
      return;
    }
    const pwRes = validatePassword(newPw);
    if (!pwRes.ok) {
      setPwError(pwRes.error);
      return;
    }
    const matchRes = validatePasswordMatch(newPw, confirmNewPw);
    if (!matchRes.ok) {
      setPwError(matchRes.error);
      return;
    }
    setPwBusy(true);
    try {
      const res = await onChangePassword(curPw, newPw);
      if (!res.ok) {
        setPwError(res.error ?? 'Current password is incorrect.');
      } else {
        setCurPw('');
        setNewPw('');
        setConfirmNewPw('');
        onNotify('Password updated and encryption key re-wrapped.', 'success');
      }
    } finally {
      setPwBusy(false);
    }
  };

  const handleChangePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecError(null);
    if (!pinAuthPassword) {
      setSecError('Enter your password to authorize changing your PIN.');
      return;
    }
    if (!/^\d{4}$|^\d{6}$/.test(newPin)) {
      setSecError('New PIN must be 4 or 6 digits.');
      return;
    }
    if (newPin !== confirmNewPin) {
      setSecError('New PIN and confirmation do not match.');
      return;
    }
    setSecBusy(true);
    try {
      const res = await onChangePinWithPassword(pinAuthPassword, newPin);
      if (!res.ok) {
        setSecError(res.error ?? 'Current password is incorrect.');
      } else {
        setPinAuthPassword('');
        setNewPin('');
        setConfirmNewPin('');
        onNotify('PIN updated and local key re-wrapped successfully.', 'success');
      }
    } finally {
      setSecBusy(false);
    }
  };

  const handleUnlockSecuritySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecGateErr(null);
    if (!secGatePw) {
      setSecGateErr('Enter your password to unlock security settings.');
      return;
    }
    setSecGateBusy(true);
    try {
      const res = await onVerifyPassword(secGatePw);
      if (!res.ok) {
        setSecGateErr(res.error ?? 'Incorrect password.');
      } else {
        setSecurityUnlocked(true);
        setSecGatePw('');
      }
    } finally {
      setSecGateBusy(false);
    }
  };

  const handleAutoLockChange = async (value: AutoLockOption) => {
    if (!securityUnlocked) {
      setSecGateErr('Verify your password first to change auto-lock settings.');
      return;
    }
    await onUpdateSettings({ ...settings, autoLockMinutes: value });
    onNotify('Auto-lock preference saved.', 'success');
  };

  const buildBackupObject = async (): Promise<BackupPayload> => {
    const receipts = await loadAllReceipts(dek);
    return {
      schemaVersion: 1,
      app: 'Expensio',
      exportedAt: new Date().toISOString(),
      settings,
      chartPreferences,
      categories,
      expenses,
      receipts,
    };
  };

  const handleExportJsonBackup = async () => {
    const payload = await buildBackupObject();
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadBlobFile(
      JSON.stringify(payload, null, 2),
      `expensio-backup-${dateStamp}.json`,
      'application/json'
    );
    onNotify('Local backup exported (PIN verifier excluded).', 'success');
  };

  const handleExportEncryptedBackup = async () => {
    if (encPassphrase.length < 6) {
      onNotify('Passphrase must be at least 6 characters.', 'error');
      return;
    }
    const payload = await buildBackupObject();
    const envelope = await encryptBackupPayload(payload, encPassphrase);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadBlobFile(
      JSON.stringify(envelope, null, 2),
      `expensio-encrypted-backup-${dateStamp}.json`,
      'application/json'
    );
    setEncPassphrase('');
    onNotify('Encrypted AES-GCM backup exported.', 'success');
  };

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setRestoreError(null);
    setPendingEncrypted(null);
    setPendingRestore(null);

    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      if (isEncryptedEnvelope(parsed)) {
        setPendingEncrypted(parsed);
        return;
      }
      const validated = validateBackupPayload(parsed);
      if (!validated.ok) {
        setRestoreError(validated.error);
        return;
      }
      const receiptIds = new Set(expenses.map((x) => x.receiptId).filter(Boolean) as string[]);
      const audit = auditBackupDuplicates(validated.payload, expenses, categories, receiptIds);
      setPendingRestore({ payload: validated.payload, audit });
    } catch {
      setRestoreError('Could not read this file. Make sure it is a valid Expensio JSON backup.');
    }
  };

  const handleUnlockEncryptedBackup = async () => {
    if (!pendingEncrypted) return;
    setRestoreError(null);
    try {
      const decrypted = await decryptBackupEnvelope(pendingEncrypted, decryptPass);
      const validated = validateBackupPayload(decrypted);
      if (!validated.ok) {
        setRestoreError(validated.error);
        return;
      }
      const receiptIds = new Set(expenses.map((x) => x.receiptId).filter(Boolean) as string[]);
      const audit = auditBackupDuplicates(validated.payload, expenses, categories, receiptIds);
      setPendingEncrypted(null);
      setDecryptPass('');
      setPendingRestore({ payload: validated.payload, audit });
    } catch {
      setRestoreError('Incorrect passphrase or corrupted encrypted backup file.');
    }
  };

  const handleWipeConfirm = async () => {
    setWipeError(null);
    if (!wipePassword) {
      setWipeError('Enter your password to confirm permanent deletion.');
      return;
    }
    const res = await onDeleteAllData(wipePassword);
    if (!res.ok) {
      setWipeError(res.error ?? 'Incorrect password. Data was not deleted.');
    }
  };

  const initials = (profile?.fullName ?? 'U')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'U';

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E293B] dark:text-white">
          Settings
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Customize charts, appearance, security, categories, and offline backups.
        </p>
      </div>

      {/* Sub-tab bar */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                active
                  ? 'bg-[#0F172A] dark:bg-[#10B981] border-[#0F172A] dark:border-[#10B981] text-white'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon size={15} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* 0. My Profile */}
      {section === 'profile' && (
        <div className="space-y-6">
          {/* Profile Summary & Session Actions */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="h-14 w-14 rounded-2xl bg-[#0F172A] dark:bg-[#10B981] text-white flex items-center justify-center text-lg font-bold shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-[#1E293B] dark:text-white truncate">
                    {profile?.fullName || 'Profile'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                    Age: {profile?.age ?? '—'} · Local-only encrypted profile
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={onLockNow}
                  className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
                >
                  <Lock size={14} />
                  Lock Now
                </button>
                <button
                  type="button"
                  onClick={onLogOut}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#0F172A] dark:bg-slate-800 hover:opacity-90 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <LogOut size={14} />
                  Log Out
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 p-3.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Your profile details, password, and PIN stay encrypted locally in this browser. Local-only profiles do not automatically synchronize across devices — export backups regularly if you switch devices.
            </div>
          </section>

          {/* Edit Name & Age */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
                Edit Personal Details
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Update your display name and age stored in your encrypted local profile.
              </p>
            </div>

            <form onSubmit={handleSaveProfileSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl" noValidate>
              <div className="space-y-1.5">
                <label
                  htmlFor="profile-edit-name"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Full Name
                </label>
                <input
                  id="profile-edit-name"
                  type="text"
                  maxLength={100}
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    if (profileErr.fullName) setProfileErr((p) => ({ ...p, fullName: undefined }));
                  }}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl border bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white ${
                    profileErr.fullName ? 'border-[#EF4444]' : 'border-slate-200 dark:border-slate-700'
                  }`}
                />
                {profileErr.fullName && (
                  <p role="alert" className="text-xs font-medium text-[#EF4444]">
                    {profileErr.fullName}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="profile-edit-age"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Age
                </label>
                <input
                  id="profile-edit-age"
                  type="text"
                  inputMode="numeric"
                  maxLength={3}
                  value={editAge}
                  onChange={(e) => {
                    setEditAge(e.target.value);
                    if (profileErr.age) setProfileErr((p) => ({ ...p, age: undefined }));
                  }}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl border bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white tabular-nums ${
                    profileErr.age ? 'border-[#EF4444]' : 'border-slate-200 dark:border-slate-700'
                  }`}
                />
                {profileErr.age && (
                  <p role="alert" className="text-xs font-medium text-[#EF4444]">
                    {profileErr.age}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={profileBusy}
                  className="min-h-[44px] px-5 rounded-xl bg-[#10B981] hover:bg-emerald-600 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {profileBusy ? 'Saving...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          </section>

          {/* Change Password & Change PIN side by side on large screens */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Change Password */}
            <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
                  Change Password
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Verify your current password to set a new one (minimum 8 characters).
                </p>
              </div>

              <form onSubmit={handleChangePasswordSubmit} className="space-y-3" noValidate>
                <div className="space-y-1">
                  <label htmlFor="prof-cur-pw" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Current Password
                  </label>
                  <PasswordInput
                    id="prof-cur-pw"
                    value={curPw}
                    onChange={setCurPw}
                    autoComplete="current-password"
                    placeholder="Enter current password"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="prof-new-pw" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    New Password (min 8 characters)
                  </label>
                  <PasswordInput
                    id="prof-new-pw"
                    value={newPw}
                    onChange={setNewPw}
                    autoComplete="new-password"
                    placeholder="Enter new password"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="prof-confirm-pw" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Confirm New Password
                  </label>
                  <PasswordInput
                    id="prof-confirm-pw"
                    value={confirmNewPw}
                    onChange={setConfirmNewPw}
                    autoComplete="new-password"
                    placeholder="Re-enter new password"
                  />
                </div>
                {pwError && (
                  <p role="alert" className="text-xs font-medium text-[#EF4444]">
                    {pwError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={pwBusy}
                  className="min-h-[44px] px-5 rounded-xl bg-[#10B981] hover:bg-emerald-600 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {pwBusy ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            </section>

            {/* Change PIN (requires password auth) */}
            <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
                  Change Quick-Unlock PIN
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Requires your account password to update your 4- or 6-digit quick-unlock PIN.
                </p>
              </div>

              <form onSubmit={handleChangePinSubmit} className="space-y-3" noValidate>
                <div className="space-y-1">
                  <label htmlFor="prof-pin-pw" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Current Password
                  </label>
                  <PasswordInput
                    id="prof-pin-pw"
                    value={pinAuthPassword}
                    onChange={setPinAuthPassword}
                    autoComplete="current-password"
                    placeholder="Verify with password"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="prof-new-pin" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    New PIN (4 or 6 digits)
                  </label>
                  <input
                    id="prof-new-pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="new-password"
                    maxLength={6}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 4 or 6 digits"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white tabular-nums"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="prof-confirm-pin" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Confirm New PIN
                  </label>
                  <input
                    id="prof-confirm-pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="new-password"
                    maxLength={6}
                    value={confirmNewPin}
                    onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="Re-enter new PIN"
                    className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white tabular-nums"
                  />
                </div>
                {secError && (
                  <p role="alert" className="text-xs font-medium text-[#EF4444]">
                    {secError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={secBusy}
                  className="min-h-[44px] px-5 rounded-xl bg-[#10B981] hover:bg-emerald-600 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                >
                  {secBusy ? 'Updating...' : 'Update PIN'}
                </button>
              </form>
            </section>
          </div>
        </div>
      )}

      {/* 1. Chart Preferences */}
      {section === 'charts' && (
        <div className="space-y-6">
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
                  Default Dashboard Chart
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Changes apply immediately on the Home Page and are saved locally.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onUpdateChartPreferences({ ...DEFAULT_CHART_PREFERENCES });
                  onNotify('Chart preferences reset to defaults.', 'success');
                }}
                className="min-h-[36px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
              >
                <RotateCcw size={13} />
                Reset Preferences
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {CHART_CATALOG.map((meta) => (
                <ChartPreviewCard
                  key={`dash-${meta.type}`}
                  meta={meta}
                  selected={chartPreferences.dashboardChart === meta.type}
                  accentColor={chartPreferences.colors[0] ?? '#10B981'}
                  onSelect={(type) => {
                    const enabled = chartPreferences.enabledCharts.includes(type)
                      ? chartPreferences.enabledCharts
                      : [...chartPreferences.enabledCharts, type];
                    onUpdateChartPreferences({
                      ...chartPreferences,
                      dashboardChart: type,
                      enabledCharts: enabled,
                    });
                    onNotify(`Dashboard chart set to ${meta.label}.`, 'success');
                  }}
                />
              ))}
            </div>
          </section>

          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
                Default Reports Chart
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose the chart displayed first when opening Reports.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {CHART_CATALOG.map((meta) => (
                <ChartPreviewCard
                  key={`rep-${meta.type}`}
                  meta={meta}
                  selected={chartPreferences.reportsChart === meta.type}
                  accentColor={chartPreferences.colors[0] ?? '#10B981'}
                  onSelect={(type) => {
                    const enabled = chartPreferences.enabledCharts.includes(type)
                      ? chartPreferences.enabledCharts
                      : [...chartPreferences.enabledCharts, type];
                    onUpdateChartPreferences({
                      ...chartPreferences,
                      reportsChart: type,
                      enabledCharts: enabled,
                    });
                    onNotify(`Reports chart set to ${meta.label}.`, 'success');
                  }}
                />
              ))}
            </div>
          </section>

          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
            <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
              Chart Display &amp; Enabled Types
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-[#1E293B] dark:text-white">
                    Show Legends
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Display labels and color keys on charts.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={chartPreferences.showLegend}
                  onChange={(e) =>
                    onUpdateChartPreferences({
                      ...chartPreferences,
                      showLegend: e.target.checked,
                    })
                  }
                  className="h-5 w-5 accent-[#10B981]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-[#1E293B] dark:text-white">
                    Chart Animations
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Smooth drawing transitions when data updates.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={chartPreferences.animations}
                  onChange={(e) =>
                    onUpdateChartPreferences({
                      ...chartPreferences,
                      animations: e.target.checked,
                    })
                  }
                  className="h-5 w-5 accent-[#10B981]"
                />
              </label>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="default-period-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Preferred Reporting Period
              </label>
              <select
                id="default-period-select"
                value={chartPreferences.defaultPeriod}
                onChange={(e) =>
                  onUpdateChartPreferences({
                    ...chartPreferences,
                    defaultPeriod: e.target.value as ReportPeriod,
                  })
                }
                className="w-full max-w-xs min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Enabled Chart Types (available in Reports switcher)
              </span>
              <div className="flex flex-wrap gap-2">
                {CHART_CATALOG.map((meta) => {
                  const enabled = chartPreferences.enabledCharts.includes(meta.type);
                  return (
                    <button
                      key={`en-${meta.type}`}
                      type="button"
                      onClick={() => toggleEnabledChart(meta.type)}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                        enabled
                          ? 'border-[#10B981] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {enabled && <Check size={13} />}
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Custom Chart Colors
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateChartPreferences({
                      ...chartPreferences,
                      colors: [...DEFAULT_CHART_COLORS],
                    })
                  }
                  className="text-xs text-[#10B981] hover:underline"
                >
                  Reset colors
                </button>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {chartPreferences.colors.slice(0, 6).map((hex, idx) => (
                  <label
                    key={idx}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    <input
                      type="color"
                      value={hex}
                      onChange={(e) => handleUpdateColor(idx, e.target.value)}
                      className="h-6 w-6 rounded cursor-pointer border-0 bg-transparent"
                      aria-label={`Chart color ${idx + 1}`}
                    />
                    <span className="text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                      {hex.toUpperCase()}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* 2. Appearance */}
      {section === 'appearance' && (
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
            Theme Appearance
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(
              [
                { id: 'light', label: 'Light Mode', desc: 'Crisp bright surface', icon: Sun },
                { id: 'dark', label: 'Dark Mode', desc: 'Midnight navy palette', icon: Moon },
                { id: 'system', label: 'System Theme', desc: 'Follows device setting', icon: Monitor },
              ] as Array<{ id: ThemeMode; label: string; desc: string; icon: React.ComponentType<{ size?: number }> }>
            ).map((opt) => {
              const Icon = opt.icon;
              const active = settings.theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, theme: opt.id })}
                  className={`p-4 rounded-2xl border text-left flex items-start gap-3 transition-colors ${
                    active
                      ? 'border-[#10B981] bg-emerald-50 dark:bg-emerald-950/40'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div
                    className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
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
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {opt.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. General */}
      {section === 'general' && (
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
          <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
            General Preferences
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="pref-currency" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Default Currency
              </label>
              <select
                id="pref-currency"
                value={settings.currency}
                onChange={(e) => {
                  onUpdateSettings({ ...settings, currency: e.target.value });
                  onNotify(`Currency updated to ${e.target.value}.`, 'success');
                }}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.symbol} {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pref-dateformat" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Date Format
              </label>
              <select
                id="pref-dateformat"
                value={settings.dateFormat}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    dateFormat: e.target.value as DateFormatOption,
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white"
              >
                <option value="DD MMM YYYY">23 Dec 2026</option>
                <option value="DD/MM/YYYY">23/12/2026</option>
                <option value="MM/DD/YYYY">12/23/2026</option>
                <option value="YYYY-MM-DD">2026-12-23</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pref-weekstart" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Week Start Day
              </label>
              <select
                id="pref-weekstart"
                value={settings.weekStartDay}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    weekStartDay: Number(e.target.value) as WeekStartDay,
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white"
              >
                <option value={1}>Monday</option>
                <option value={0}>Sunday</option>
              </select>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Changing the default currency never converts or combines historical records recorded in a different currency. Totals always show strictly matching currency records.
          </p>
        </section>
      )}

      {/* 4. Categories */}
      {section === 'categories' && (
        <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <CategoryManager
            categories={categories}
            expenses={expenses}
            currency={settings.currency}
            onSaveCategory={onSaveCategory}
            onDeleteCategory={onDeleteCategory}
          />
        </section>
      )}

      {/* 5. Security */}
      {section === 'security' && (
        <div className="space-y-6">
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
                  Session &amp; Lock Controls
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Lock uses quick PIN unlock; Log Out requires your password to sign back in.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onLockNow}
                  className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Lock size={14} />
                  Lock Now
                </button>
                <button
                  type="button"
                  onClick={onLogOut}
                  className="min-h-[40px] px-4 rounded-xl bg-[#0F172A] dark:bg-[#10B981] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <LogOut size={14} />
                  Log Out
                </button>
              </div>
            </div>

            {!securityUnlocked ? (
              <form
                onSubmit={handleUnlockSecuritySettings}
                className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 space-y-3 max-w-md"
              >
                <p className="text-xs font-medium text-[#1E293B] dark:text-white">
                  Verify your password before modifying auto-lock security settings.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1">
                    <PasswordInput
                      id="sec-gate-password"
                      value={secGatePw}
                      onChange={setSecGatePw}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={secGateBusy}
                    className="min-h-[46px] px-4 rounded-xl bg-[#10B981] hover:bg-emerald-600 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    {secGateBusy ? 'Verifying...' : 'Verify'}
                  </button>
                </div>
                {secGateErr && (
                  <p role="alert" className="text-xs font-medium text-[#EF4444]">
                    {secGateErr}
                  </p>
                )}
              </form>
            ) : (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <Check size={14} />
                  Security settings unlocked — select auto-lock timeout:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      { val: 0, label: 'Immediately' },
                      { val: 1, label: 'After 1 minute' },
                      { val: 5, label: 'After 5 minutes' },
                      { val: 15, label: 'After 15 minutes' },
                    ] as Array<{ val: AutoLockOption; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => handleAutoLockChange(opt.val)}
                      className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium transition-colors ${
                        settings.autoLockMinutes === opt.val
                          ? 'border-[#10B981] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
                  Credentials &amp; Encryption Details
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage your password and quick-unlock PIN ({securityMeta.pinLength} digits) inside My Profile.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSection('profile')}
                className="min-h-[38px] px-3.5 rounded-xl border border-[#10B981] text-xs font-semibold text-[#10B981] hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
              >
                Open My Profile
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed space-y-1.5">
              <p>
                <strong>How your data is protected:</strong> Neither your password nor your PIN is ever stored in plaintext. Expensio uses separate salted PBKDF2-SHA256 verifiers (150,000 iterations each) and dual-wraps a single random 256-bit AES-GCM key that encrypts every expense, category, receipt, preference, and your profile inside IndexedDB.
              </p>
              <p>
                <strong>Recovery &amp; sync limitations:</strong> Local-only profiles do not synchronize across devices automatically. If you forget your password and PIN, there is no remote recovery option. Export backups regularly to avoid losing access.
              </p>
            </div>
          </section>
        </div>
      )}

      {/* 6. Data & Backup */}
      {section === 'data' && (
        <div className="space-y-6">
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
              Export &amp; Backups
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Backups preserve expenses, categories, receipts, and chart preferences. PINs and PIN verifiers are never included.
            </p>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const csv = buildExpensesCsv(expenses, categories);
                  downloadBlobFile(csv, 'expensio-all-expenses.csv', 'text/csv;charset=utf-8');
                  onNotify('All expenses exported as CSV.', 'success');
                }}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#1E293B] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
              >
                <Download size={15} />
                Export All CSV
              </button>

              <button
                type="button"
                onClick={handleExportJsonBackup}
                className="min-h-[42px] px-4 rounded-xl bg-[#0F172A] dark:bg-slate-800 text-white text-xs font-semibold hover:opacity-90 flex items-center gap-1.5"
              >
                <Download size={15} />
                Download Backup (JSON)
              </button>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3 max-w-md">
              <h3 className="text-sm font-semibold text-[#1E293B] dark:text-white">
                Encrypted Backup (AES-GCM-256)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Protect your exported backup file with a separate passphrase (minimum 6 characters).
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={encPassphrase}
                  onChange={(e) => setEncPassphrase(e.target.value)}
                  placeholder="Backup passphrase"
                  aria-label="Encrypted backup passphrase"
                  className="flex-1 min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-[#1E293B] dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleExportEncryptedBackup}
                  className="min-h-[42px] px-4 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold whitespace-nowrap"
                >
                  Save Encrypted
                </button>
              </div>
            </div>
          </section>

          {/* Restore */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#1E293B] dark:text-white">
              Restore Backup
            </h2>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFilePicked}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-[#10B981] text-xs font-semibold text-[#1E293B] dark:text-slate-200 flex items-center gap-2 transition-colors"
            >
              <Upload size={16} />
              Choose Backup File (.json)
            </button>

            {restoreError && (
              <p role="alert" className="text-xs font-medium text-[#EF4444]">
                {restoreError}
              </p>
            )}

            {pendingEncrypted && (
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 space-y-3 max-w-md">
                <p className="text-xs font-medium text-[#1E293B] dark:text-white">
                  This backup is encrypted. Enter its passphrase to validate and preview before restoring.
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={decryptPass}
                    onChange={(e) => setDecryptPass(e.target.value)}
                    placeholder="Enter backup passphrase"
                    className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-[#1E293B] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleUnlockEncryptedBackup}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#10B981] text-white text-xs font-semibold"
                  >
                    Unlock
                  </button>
                </div>
              </div>
            )}

            {pendingRestore && (
              <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4 space-y-3">
                <div className="text-sm font-semibold text-[#1E293B] dark:text-white">
                  Backup Validated
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed tabular-nums">
                  Found {pendingRestore.payload.expenses.length} expenses and{' '}
                  {pendingRestore.payload.categories.length} categories.{' '}
                  {pendingRestore.audit.duplicateExpenseIds.length > 0
                    ? `${pendingRestore.audit.duplicateExpenseIds.length} duplicate expense IDs detected and will be skipped in Merge mode.`
                    : 'No duplicate IDs detected.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await onRestoreBackup(
                        pendingRestore.payload,
                        'merge',
                        pendingRestore.audit
                      );
                      setPendingRestore(null);
                    }}
                    className="min-h-[40px] px-4 rounded-xl bg-[#10B981] text-white text-xs font-semibold"
                  >
                    Merge New Records ({pendingRestore.audit.newExpenses.length})
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onRestoreBackup(
                        pendingRestore.payload,
                        'replace',
                        pendingRestore.audit
                      );
                      setPendingRestore(null);
                    }}
                    className="min-h-[40px] px-4 rounded-xl border border-amber-400 text-amber-800 dark:text-amber-300 text-xs font-semibold"
                  >
                    Replace Existing Data
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingRestore(null)}
                    className="min-h-[40px] px-3 rounded-xl text-xs text-slate-600 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Danger zone */}
          <section className="rounded-3xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/70 p-5 sm:p-6 space-y-3">
            <h2 className="text-base font-semibold text-[#EF4444]">
              Delete All Local Data
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Permanently erases all encrypted expenses, categories, receipts, preferences, and your PIN from this device.
            </p>
            {!showWipeConfirm ? (
              <button
                type="button"
                onClick={() => setShowWipeConfirm(true)}
                className="min-h-[42px] px-4 rounded-xl border border-red-300 dark:border-red-800 text-[#EF4444] hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold flex items-center gap-1.5"
              >
                <Trash2 size={15} />
                Delete All Data
              </button>
            ) : (
              <div className="space-y-3 max-w-sm pt-2">
                <label htmlFor="wipe-password-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Enter your account password to confirm permanent deletion:
                </label>
                <PasswordInput
                  id="wipe-password-input"
                  value={wipePassword}
                  onChange={setWipePassword}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  hasError={Boolean(wipeError)}
                />
                {wipeError && (
                  <p role="alert" className="text-xs font-medium text-[#EF4444]">
                    {wipeError}
                  </p>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowWipeConfirm(false);
                      setWipePassword('');
                      setWipeError(null);
                    }}
                    className="min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleWipeConfirm}
                    className="min-h-[40px] px-4 rounded-xl bg-[#EF4444] text-white text-xs font-semibold"
                  >
                    Confirm Delete Everything
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
