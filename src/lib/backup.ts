import {
  ALL_CHART_TYPES,
  BackupPayload,
  Category,
  ChartPreferences,
  DEFAULT_APP_SETTINGS,
  DEFAULT_CHART_PREFERENCES,
  EncryptedBackupEnvelope,
  Expense,
  ReceiptRecord,
} from '../types';
import { isValidDateKey } from './dates';

export function isEncryptedEnvelope(data: unknown): data is EncryptedBackupEnvelope {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  return (
    obj.app === 'Expensio' &&
    obj.encrypted === true &&
    obj.algorithm === 'AES-GCM-256' &&
    obj.kdf === 'PBKDF2-SHA256' &&
    typeof obj.salt === 'string' &&
    typeof obj.iv === 'string' &&
    typeof obj.ciphertext === 'string' &&
    typeof obj.iterations === 'number' &&
    obj.iterations >= 10000
  );
}

export interface BackupValidationResult {
  ok: true;
  payload: BackupPayload;
}

export interface BackupValidationError {
  ok: false;
  error: string;
}

export function validateBackupPayload(
  raw: unknown
): BackupValidationResult | BackupValidationError {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Backup file is not a valid JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'Expensio' || obj.schemaVersion !== 1) {
    return { ok: false, error: 'Unrecognized backup format or version.' };
  }
  if (!Array.isArray(obj.expenses) || !Array.isArray(obj.categories)) {
    return { ok: false, error: 'Backup is missing expenses or categories lists.' };
  }

  // Explicitly strip any accidental security/PIN fields
  const cleanCategories: Category[] = [];
  for (const item of obj.categories) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    if (typeof c.id !== 'string' || !c.id.trim() || typeof c.name !== 'string' || !c.name.trim()) {
      return { ok: false, error: 'Backup contains an invalid category entry.' };
    }
    cleanCategories.push({
      id: c.id.trim(),
      name: c.name.trim().slice(0, 60),
      icon: typeof c.icon === 'string' ? c.icon : 'Tag',
      color: typeof c.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : '#10B981',
      archived: Boolean(c.archived),
      createdAt: typeof c.createdAt === 'string' ? c.createdAt : new Date().toISOString(),
      updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : new Date().toISOString(),
    });
  }

  const cleanExpenses: Expense[] = [];
  for (const item of obj.expenses) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Record<string, unknown>;
    if (
      typeof e.id !== 'string' ||
      !e.id.trim() ||
      typeof e.amountMinor !== 'number' ||
      !Number.isInteger(e.amountMinor) ||
      e.amountMinor <= 0 ||
      typeof e.currency !== 'string' ||
      !/^[A-Z]{3}$/.test(e.currency) ||
      typeof e.categoryId !== 'string' ||
      typeof e.date !== 'string' ||
      !isValidDateKey(e.date)
    ) {
      return { ok: false, error: 'Backup contains an invalid expense record.' };
    }
    cleanExpenses.push({
      id: e.id.trim(),
      amountMinor: e.amountMinor,
      currency: e.currency,
      categoryId: e.categoryId,
      date: e.date,
      title: typeof e.title === 'string' ? e.title.slice(0, 120) : undefined,
      description: typeof e.description === 'string' ? e.description.slice(0, 500) : undefined,
      paymentMethod: typeof e.paymentMethod === 'string' ? (e.paymentMethod as Expense['paymentMethod']) : undefined,
      receiptId: typeof e.receiptId === 'string' ? e.receiptId : undefined,
      notes: typeof e.notes === 'string' ? e.notes.slice(0, 1000) : undefined,
      createdAt: typeof e.createdAt === 'string' ? e.createdAt : new Date().toISOString(),
      updatedAt: typeof e.updatedAt === 'string' ? e.updatedAt : new Date().toISOString(),
    });
  }

  const cleanReceipts: ReceiptRecord[] = [];
  if (Array.isArray(obj.receipts)) {
    for (const item of obj.receipts) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      if (
        typeof r.id === 'string' &&
        typeof r.dataUrl === 'string' &&
        /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(r.dataUrl)
      ) {
        cleanReceipts.push({
          id: r.id,
          dataUrl: r.dataUrl,
          mimeType: typeof r.mimeType === 'string' ? r.mimeType : 'image/jpeg',
          sizeBytes: typeof r.sizeBytes === 'number' ? r.sizeBytes : r.dataUrl.length,
          name: typeof r.name === 'string' ? r.name.slice(0, 120) : 'receipt.jpg',
          createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
        });
      }
    }
  }

  const rawSettings = (obj.settings ?? {}) as Record<string, unknown>;
  const settings = {
    currency:
      typeof rawSettings.currency === 'string' && /^[A-Z]{3}$/.test(rawSettings.currency)
        ? rawSettings.currency
        : DEFAULT_APP_SETTINGS.currency,
    dateFormat:
      rawSettings.dateFormat === 'DD/MM/YYYY' ||
      rawSettings.dateFormat === 'MM/DD/YYYY' ||
      rawSettings.dateFormat === 'YYYY-MM-DD' ||
      rawSettings.dateFormat === 'DD MMM YYYY'
        ? rawSettings.dateFormat
        : DEFAULT_APP_SETTINGS.dateFormat,
    weekStartDay: rawSettings.weekStartDay === 0 || rawSettings.weekStartDay === 1
      ? rawSettings.weekStartDay
      : DEFAULT_APP_SETTINGS.weekStartDay,
    theme:
      rawSettings.theme === 'light' ||
      rawSettings.theme === 'dark' ||
      rawSettings.theme === 'system'
        ? rawSettings.theme
        : DEFAULT_APP_SETTINGS.theme,
    autoLockMinutes:
      rawSettings.autoLockMinutes === 0 ||
      rawSettings.autoLockMinutes === 1 ||
      rawSettings.autoLockMinutes === 5 ||
      rawSettings.autoLockMinutes === 15
        ? rawSettings.autoLockMinutes
        : DEFAULT_APP_SETTINGS.autoLockMinutes,
  };

  const rawPrefs = (obj.chartPreferences ?? {}) as Record<string, unknown>;
  const enabledCharts = Array.isArray(rawPrefs.enabledCharts)
    ? rawPrefs.enabledCharts.filter((t): t is ChartPreferences['dashboardChart'] =>
        ALL_CHART_TYPES.includes(t as ChartPreferences['dashboardChart'])
      )
    : [];

  const chartPreferences: ChartPreferences = {
    dashboardChart: ALL_CHART_TYPES.includes(rawPrefs.dashboardChart as ChartPreferences['dashboardChart'])
      ? (rawPrefs.dashboardChart as ChartPreferences['dashboardChart'])
      : DEFAULT_CHART_PREFERENCES.dashboardChart,
    reportsChart: ALL_CHART_TYPES.includes(rawPrefs.reportsChart as ChartPreferences['reportsChart'])
      ? (rawPrefs.reportsChart as ChartPreferences['reportsChart'])
      : DEFAULT_CHART_PREFERENCES.reportsChart,
    enabledCharts: enabledCharts.length > 0 ? enabledCharts : [...DEFAULT_CHART_PREFERENCES.enabledCharts],
    colors:
      Array.isArray(rawPrefs.colors) &&
      rawPrefs.colors.length >= 4 &&
      rawPrefs.colors.every((c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c))
        ? rawPrefs.colors
        : [...DEFAULT_CHART_PREFERENCES.colors],
    showLegend:
      typeof rawPrefs.showLegend === 'boolean'
        ? rawPrefs.showLegend
        : DEFAULT_CHART_PREFERENCES.showLegend,
    animations:
      typeof rawPrefs.animations === 'boolean'
        ? rawPrefs.animations
        : DEFAULT_CHART_PREFERENCES.animations,
    defaultPeriod:
      rawPrefs.defaultPeriod === 'daily' ||
      rawPrefs.defaultPeriod === 'weekly' ||
      rawPrefs.defaultPeriod === 'monthly' ||
      rawPrefs.defaultPeriod === 'yearly' ||
      rawPrefs.defaultPeriod === 'custom'
        ? rawPrefs.defaultPeriod
        : DEFAULT_CHART_PREFERENCES.defaultPeriod,
  };

  return {
    ok: true,
    payload: {
      schemaVersion: 1,
      app: 'Expensio',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      settings,
      chartPreferences,
      categories: cleanCategories,
      expenses: cleanExpenses,
      receipts: cleanReceipts,
    },
  };
}

export interface DuplicateAudit {
  duplicateExpenseIds: string[];
  newExpenses: Expense[];
  duplicateCategoryIds: string[];
  newCategories: Category[];
  newReceipts: ReceiptRecord[];
}

export function auditBackupDuplicates(
  payload: BackupPayload,
  existingExpenses: Expense[],
  existingCategories: Category[],
  existingReceiptIds: Set<string>
): DuplicateAudit {
  const expIds = new Set(existingExpenses.map((e) => e.id));
  const catIds = new Set(existingCategories.map((c) => c.id));

  const duplicateExpenseIds: string[] = [];
  const newExpenses: Expense[] = [];
  const seenInBackup = new Set<string>();

  for (const exp of payload.expenses) {
    if (expIds.has(exp.id) || seenInBackup.has(exp.id)) {
      duplicateExpenseIds.push(exp.id);
    } else {
      seenInBackup.add(exp.id);
      newExpenses.push(exp);
    }
  }

  const duplicateCategoryIds: string[] = [];
  const newCategories: Category[] = [];
  const seenCats = new Set<string>();
  for (const cat of payload.categories) {
    if (catIds.has(cat.id) || seenCats.has(cat.id)) {
      duplicateCategoryIds.push(cat.id);
    } else {
      seenCats.add(cat.id);
      newCategories.push(cat);
    }
  }

  const newReceipts = (payload.receipts ?? []).filter((r) => !existingReceiptIds.has(r.id));

  return {
    duplicateExpenseIds,
    newExpenses,
    duplicateCategoryIds,
    newCategories,
    newReceipts,
  };
}
