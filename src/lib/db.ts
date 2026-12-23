import {
  AppSettings,
  Category,
  ChartPreferences,
  DEFAULT_APP_SETTINGS,
  DEFAULT_CHART_PREFERENCES,
  Expense,
  ReceiptRecord,
  SecurityMeta,
  UserProfile,
} from '../types';
import {
  decryptJsonRecord,
  EncryptedBlobRecord,
  encryptJsonRecord,
} from './crypto';

const DB_NAME = 'expensio_db';
const DB_VERSION = 1;

const STORE_META = 'meta';
const STORE_EXPENSES = 'expenses';
const STORE_CATEGORIES = 'categories';
const STORE_RECEIPTS = 'receipts';

const KEY_SECURITY = 'security';
const KEY_THEME_HINT = 'theme_hint';
const KEY_SETTINGS = 'settings';
const KEY_CHART_PREFS = 'chart_prefs';
const KEY_PROFILE = 'profile';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_EXPENSES)) {
        db.createObjectStore(STORE_EXPENSES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CATEGORIES)) {
        db.createObjectStore(STORE_CATEGORIES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_RECEIPTS)) {
        db.createObjectStore(STORE_RECEIPTS, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Failed to open local database.'));
    };
  });
  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Database operation failed.'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Database transaction failed.'));
    tx.onabort = () => reject(tx.error ?? new Error('Database transaction aborted.'));
  });
}

// --- Unencrypted metadata (no financial data or plaintext PINs) ---

export async function getSecurityMeta(): Promise<SecurityMeta | null> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readonly');
  const row = await reqToPromise(tx.objectStore(STORE_META).get(KEY_SECURITY));
  return row ? (row.value as SecurityMeta) : null;
}

export async function saveSecurityMeta(meta: SecurityMeta): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).put({ key: KEY_SECURITY, value: meta });
  await txDone(tx);
}

export async function getThemeHint(): Promise<AppSettings['theme']> {
  try {
    const db = await openDatabase();
    const tx = db.transaction(STORE_META, 'readonly');
    const row = await reqToPromise(tx.objectStore(STORE_META).get(KEY_THEME_HINT));
    if (row && (row.value === 'light' || row.value === 'dark' || row.value === 'system')) {
      return row.value;
    }
  } catch {
    // Fallback to localStorage hint
  }
  const ls = typeof localStorage !== 'undefined' ? localStorage.getItem('expensio_theme') : null;
  if (ls === 'light' || ls === 'dark' || ls === 'system') return ls;
  return 'system';
}

export async function saveThemeHint(theme: AppSettings['theme']): Promise<void> {
  try {
    localStorage.setItem('expensio_theme', theme);
  } catch {
    // Ignore storage quota errors
  }
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).put({ key: KEY_THEME_HINT, value: theme });
  await txDone(tx);
}

// --- Encrypted App Settings & Chart Preferences ---

export async function loadSettings(dek: CryptoKey): Promise<AppSettings> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readonly');
  const row = await reqToPromise(tx.objectStore(STORE_META).get(KEY_SETTINGS));
  if (!row?.value) return { ...DEFAULT_APP_SETTINGS };
  try {
    const parsed = await decryptJsonRecord<AppSettings>(row.value as EncryptedBlobRecord, dek);
    return { ...DEFAULT_APP_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export async function saveSettings(settings: AppSettings, dek: CryptoKey): Promise<void> {
  const encrypted = await encryptJsonRecord(KEY_SETTINGS, settings, dek);
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).put({ key: KEY_SETTINGS, value: encrypted });
  await txDone(tx);
  await saveThemeHint(settings.theme);
}

export async function loadChartPreferences(dek: CryptoKey): Promise<ChartPreferences> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readonly');
  const row = await reqToPromise(tx.objectStore(STORE_META).get(KEY_CHART_PREFS));
  if (!row?.value) return { ...DEFAULT_CHART_PREFERENCES };
  try {
    const parsed = await decryptJsonRecord<ChartPreferences>(row.value as EncryptedBlobRecord, dek);
    return { ...DEFAULT_CHART_PREFERENCES, ...parsed };
  } catch {
    return { ...DEFAULT_CHART_PREFERENCES };
  }
}

export async function saveChartPreferences(
  prefs: ChartPreferences,
  dek: CryptoKey
): Promise<void> {
  const encrypted = await encryptJsonRecord(KEY_CHART_PREFS, prefs, dek);
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).put({ key: KEY_CHART_PREFS, value: encrypted });
  await txDone(tx);
}

// --- Encrypted User Profile (Full Name & Age never stored in plaintext) ---

export async function loadProfile(dek: CryptoKey): Promise<UserProfile | null> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readonly');
  const row = await reqToPromise(tx.objectStore(STORE_META).get(KEY_PROFILE));
  if (!row?.value) return null;
  try {
    const parsed = await decryptJsonRecord<UserProfile>(row.value as EncryptedBlobRecord, dek);
    if (
      parsed &&
      typeof parsed.fullName === 'string' &&
      parsed.fullName.trim().length > 0 &&
      typeof parsed.age === 'number' &&
      Number.isInteger(parsed.age) &&
      parsed.age >= 1
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveProfile(profile: UserProfile, dek: CryptoKey): Promise<void> {
  const encrypted = await encryptJsonRecord(KEY_PROFILE, profile, dek);
  const db = await openDatabase();
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).put({ key: KEY_PROFILE, value: encrypted });
  await txDone(tx);
}

// --- Encrypted Categories ---

export async function loadCategories(dek: CryptoKey): Promise<Category[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_CATEGORIES, 'readonly');
  const rows = (await reqToPromise(tx.objectStore(STORE_CATEGORIES).getAll())) as EncryptedBlobRecord[];
  const result: Category[] = [];
  for (const row of rows) {
    result.push(await decryptJsonRecord<Category>(row, dek));
  }
  return result.sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveCategory(category: Category, dek: CryptoKey): Promise<void> {
  const encrypted = await encryptJsonRecord(category.id, category, dek);
  const db = await openDatabase();
  const tx = db.transaction(STORE_CATEGORIES, 'readwrite');
  tx.objectStore(STORE_CATEGORIES).put(encrypted);
  await txDone(tx);
}

export async function deleteCategoryRecord(categoryId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_CATEGORIES, 'readwrite');
  tx.objectStore(STORE_CATEGORIES).delete(categoryId);
  await txDone(tx);
}

// --- Encrypted Expenses ---

export async function loadExpenses(dek: CryptoKey): Promise<Expense[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_EXPENSES, 'readonly');
  const rows = (await reqToPromise(tx.objectStore(STORE_EXPENSES).getAll())) as EncryptedBlobRecord[];
  const result: Expense[] = [];
  for (const row of rows) {
    result.push(await decryptJsonRecord<Expense>(row, dek));
  }
  return result.sort((a, b) =>
    a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)
  );
}

export async function saveExpense(expense: Expense, dek: CryptoKey): Promise<void> {
  const encrypted = await encryptJsonRecord(expense.id, expense, dek);
  const db = await openDatabase();
  const tx = db.transaction(STORE_EXPENSES, 'readwrite');
  tx.objectStore(STORE_EXPENSES).put(encrypted);
  await txDone(tx);
}

export async function deleteExpenseRecord(expenseId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_EXPENSES, 'readwrite');
  tx.objectStore(STORE_EXPENSES).delete(expenseId);
  await txDone(tx);
}

// --- Encrypted Receipts ---

export async function saveReceipt(receipt: ReceiptRecord, dek: CryptoKey): Promise<void> {
  const encrypted = await encryptJsonRecord(receipt.id, receipt, dek);
  const db = await openDatabase();
  const tx = db.transaction(STORE_RECEIPTS, 'readwrite');
  tx.objectStore(STORE_RECEIPTS).put(encrypted);
  await txDone(tx);
}

export async function loadReceipt(
  receiptId: string,
  dek: CryptoKey
): Promise<ReceiptRecord | null> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_RECEIPTS, 'readonly');
  const row = (await reqToPromise(tx.objectStore(STORE_RECEIPTS).get(receiptId))) as
    | EncryptedBlobRecord
    | undefined;
  if (!row) return null;
  return decryptJsonRecord<ReceiptRecord>(row, dek);
}

export async function loadAllReceipts(dek: CryptoKey): Promise<ReceiptRecord[]> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_RECEIPTS, 'readonly');
  const rows = (await reqToPromise(tx.objectStore(STORE_RECEIPTS).getAll())) as EncryptedBlobRecord[];
  const result: ReceiptRecord[] = [];
  for (const row of rows) {
    result.push(await decryptJsonRecord<ReceiptRecord>(row, dek));
  }
  return result;
}

export async function listReceiptIds(): Promise<Set<string>> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_RECEIPTS, 'readonly');
  const keys = (await reqToPromise(tx.objectStore(STORE_RECEIPTS).getAllKeys())) as IDBValidKey[];
  return new Set(keys.map(String));
}

export async function deleteReceiptRecord(receiptId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORE_RECEIPTS, 'readwrite');
  tx.objectStore(STORE_RECEIPTS).delete(receiptId);
  await txDone(tx);
}

// --- Bulk Restore / Clear ---

export async function clearDataStoresOnly(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_EXPENSES, STORE_CATEGORIES, STORE_RECEIPTS], 'readwrite');
  tx.objectStore(STORE_EXPENSES).clear();
  tx.objectStore(STORE_CATEGORIES).clear();
  tx.objectStore(STORE_RECEIPTS).clear();
  await txDone(tx);
}

export async function wipeEntireDatabase(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORE_META, STORE_EXPENSES, STORE_CATEGORIES, STORE_RECEIPTS],
    'readwrite'
  );
  tx.objectStore(STORE_META).clear();
  tx.objectStore(STORE_EXPENSES).clear();
  tx.objectStore(STORE_CATEGORIES).clear();
  tx.objectStore(STORE_RECEIPTS).clear();
  await txDone(tx);
  try {
    localStorage.removeItem('expensio_theme');
  } catch {
    // ignore
  }
}

export async function saveBatchRecords(
  expenses: Expense[],
  categories: Category[],
  receipts: ReceiptRecord[],
  dek: CryptoKey
): Promise<void> {
  const encExpenses = await Promise.all(
    expenses.map((e) => encryptJsonRecord(e.id, e, dek))
  );
  const encCategories = await Promise.all(
    categories.map((c) => encryptJsonRecord(c.id, c, dek))
  );
  const encReceipts = await Promise.all(
    receipts.map((r) => encryptJsonRecord(r.id, r, dek))
  );

  const db = await openDatabase();
  const tx = db.transaction([STORE_EXPENSES, STORE_CATEGORIES, STORE_RECEIPTS], 'readwrite');
  for (const r of encCategories) tx.objectStore(STORE_CATEGORIES).put(r);
  for (const r of encExpenses) tx.objectStore(STORE_EXPENSES).put(r);
  for (const r of encReceipts) tx.objectStore(STORE_RECEIPTS).put(r);
  await txDone(tx);
}

/**
 * Optimizes an uploaded/captured receipt image by resizing and compressing to JPEG.
 */
export async function optimizeReceiptImage(file: File): Promise<{
  dataUrl: string;
  mimeType: string;
  sizeBytes: number;
  name: string;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image is too large (maximum 15 MB before optimization).');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = bitmapUrl;
    });

    const maxDim = 1280;
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas compression unavailable.');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    const approxBytes = Math.round((dataUrl.length * 3) / 4);
    return {
      dataUrl,
      mimeType: 'image/jpeg',
      sizeBytes: approxBytes,
      name: file.name || 'receipt.jpg',
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
