export type ThemeMode = 'light' | 'dark' | 'system';

export type AutoLockOption = 0 | 1 | 5 | 15;

export type WeekStartDay = 0 | 1; // 0 = Sunday, 1 = Monday

export type DateFormatOption = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD' | 'DD MMM YYYY';

export type NavTab = 'home' | 'expenses' | 'tracker' | 'reports' | 'settings';

export type ChartType =
  | 'pie'
  | 'doughnut'
  | 'bar'
  | 'line'
  | 'area'
  | 'horizontalBar'
  | 'heatmap';

export type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';

export type ExpenseSortOption = 'newest' | 'oldest' | 'highest' | 'lowest';

export type PaymentMethod =
  | 'Cash'
  | 'UPI'
  | 'Debit Card'
  | 'Credit Card'
  | 'Net Banking'
  | 'Digital Wallet'
  | 'Other';

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
  locale: string;
  decimals: number;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  amountMinor: number; // Always integer minor currency units (> 0)
  currency: string;
  categoryId: string;
  date: string; // YYYY-MM-DD (local date)
  title?: string;
  description?: string;
  paymentMethod?: PaymentMethod;
  receiptId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptRecord {
  id: string;
  dataUrl: string; // Optimized image data URL (JPEG/WebP)
  mimeType: string;
  sizeBytes: number;
  name: string;
  createdAt: string;
}

export interface ChartPreferences {
  dashboardChart: ChartType;
  reportsChart: ChartType;
  enabledCharts: ChartType[];
  colors: string[];
  showLegend: boolean;
  animations: boolean;
  defaultPeriod: ReportPeriod;
}

export interface AppSettings {
  currency: string;
  dateFormat: DateFormatOption;
  weekStartDay: WeekStartDay;
  theme: ThemeMode;
  autoLockMinutes: AutoLockOption;
}

export interface UserProfile {
  fullName: string;
  age: number;
  createdAt: string;
  updatedAt: string;
}

export interface SecurityMeta {
  pinLength: 4 | 6;
  verifierSalt: string; // base64
  verifierHash: string; // base64 (PBKDF2-SHA256)
  dekSalt: string; // base64
  wrappedDek: string; // base64 (AES-GCM wrapped DEK)
  wrappedDekIv: string; // base64
  iterations: number;
  failedAttempts: number;
  lockoutUntil: number | null; // epoch ms
  onboarded: boolean;
  updatedAt: string;
  // Optional password & profile fields (migrated non-destructively for existing users)
  hasPassword?: boolean;
  pwVerifierSalt?: string; // base64
  pwVerifierHash?: string; // base64 (PBKDF2-SHA256)
  pwDekSalt?: string; // base64
  pwWrappedDek?: string; // base64 (same DEK wrapped with password KEK)
  pwWrappedDekIv?: string; // base64
  pwIterations?: number;
  pwFailedAttempts?: number;
  pwLockoutUntil?: number | null;
  signedOut?: boolean;
  profileCreated?: boolean;
}

export interface DateRange {
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
}

export interface BackupPayload {
  schemaVersion: 1;
  app: 'Expensio';
  exportedAt: string;
  settings: AppSettings;
  chartPreferences: ChartPreferences;
  categories: Category[];
  expenses: Expense[];
  receipts?: ReceiptRecord[];
}

export interface EncryptedBackupEnvelope {
  schemaVersion: 1;
  app: 'Expensio';
  encrypted: true;
  algorithm: 'AES-GCM-256';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

export const SUPPORTED_CURRENCIES: CurrencyConfig[] = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN', decimals: 2 },
  { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US', decimals: 2 },
  { code: 'EUR', symbol: '€', name: 'Euro', locale: 'de-DE', decimals: 2 },
  { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB', decimals: 2 },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', locale: 'en-AE', decimals: 2 },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', locale: 'en-CA', decimals: 2 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU', decimals: 2 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', locale: 'en-SG', decimals: 2 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP', decimals: 0 },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', locale: 'de-CH', decimals: 2 },
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Cash',
  'Debit Card',
  'Credit Card',
  'Net Banking',
  'Digital Wallet',
  'Other',
];

export const DEFAULT_CHART_COLORS: string[] = [
  '#10B981', // Emerald
  '#0EA5E9', // Sky
  '#6366F1', // Indigo
  '#F59E0B', // Amber
  '#EC4899', // Pink
  '#14B8A6', // Teal
  '#8B5CF6', // Violet
  '#F97316', // Orange
  '#64748B', // Slate
  '#EF4444', // Red
];

export const ALL_CHART_TYPES: ChartType[] = [
  'pie',
  'doughnut',
  'bar',
  'line',
  'area',
  'horizontalBar',
  'heatmap',
];

export interface ChartMeta {
  type: ChartType;
  label: string;
  description: string;
  purpose: string;
}

export const CHART_CATALOG: ChartMeta[] = [
  {
    type: 'doughnut',
    label: 'Doughnut Chart',
    description: 'Category distribution ring with total spend in the center.',
    purpose: 'Category distribution',
  },
  {
    type: 'pie',
    label: 'Pie Chart',
    description: 'Proportional slice view showing each category share.',
    purpose: 'Category percentages',
  },
  {
    type: 'bar',
    label: 'Vertical Bar Chart',
    description: 'Column chart ideal for comparing spending across periods.',
    purpose: 'Period comparisons',
  },
  {
    type: 'horizontalBar',
    label: 'Horizontal Bar Chart',
    description: 'Ranked bar view comparing totals across categories.',
    purpose: 'Category comparisons',
  },
  {
    type: 'line',
    label: 'Line Chart',
    description: 'Smooth line graph highlighting spending trends over time.',
    purpose: 'Spending trends',
  },
  {
    type: 'area',
    label: 'Area Chart',
    description: 'Filled trend curve illustrating spending volume patterns.',
    purpose: 'Spending patterns over time',
  },
  {
    type: 'heatmap',
    label: 'Calendar Heatmap',
    description: 'Daily intensity grid revealing high- and low-spend days.',
    purpose: 'Daily spending intensity',
  },
];

export interface SuggestedCategoryTemplate {
  name: string;
  icon: string;
  color: string;
}

// Suggestions only — NEVER auto-created without user selection
export const SUGGESTED_CATEGORIES: SuggestedCategoryTemplate[] = [
  { name: 'Food', icon: 'Utensils', color: '#F97316' },
  { name: 'Groceries', icon: 'ShoppingBasket', color: '#10B981' },
  { name: 'Petrol', icon: 'Fuel', color: '#F59E0B' },
  { name: 'Transport', icon: 'Bus', color: '#0EA5E9' },
  { name: 'Shopping', icon: 'ShoppingBag', color: '#EC4899' },
  { name: 'Rent', icon: 'Home', color: '#6366F1' },
  { name: 'Electricity', icon: 'Zap', color: '#EAB308' },
  { name: 'Healthcare', icon: 'HeartPulse', color: '#EF4444' },
  { name: 'Education', icon: 'GraduationCap', color: '#8B5CF6' },
  { name: 'Entertainment', icon: 'Film', color: '#A855F7' },
  { name: 'Travel', icon: 'Plane', color: '#06B6D4' },
  { name: 'Clothing', icon: 'Shirt', color: '#14B8A6' },
  { name: 'Subscriptions', icon: 'Repeat', color: '#3B82F6' },
  { name: 'Other', icon: 'Tag', color: '#64748B' },
];

export const CATEGORY_ICON_NAMES = [
  'Utensils',
  'ShoppingBasket',
  'Fuel',
  'Bus',
  'ShoppingBag',
  'Home',
  'Zap',
  'HeartPulse',
  'GraduationCap',
  'Film',
  'Plane',
  'Shirt',
  'Repeat',
  'Coffee',
  'Phone',
  'Wifi',
  'Wrench',
  'Gift',
  'Dumbbell',
  'BookOpen',
  'Car',
  'Tag',
] as const;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  currency: 'INR',
  dateFormat: 'DD MMM YYYY',
  weekStartDay: 1,
  theme: 'system',
  autoLockMinutes: 5,
};

export const DEFAULT_CHART_PREFERENCES: ChartPreferences = {
  dashboardChart: 'doughnut',
  reportsChart: 'bar',
  enabledCharts: [...ALL_CHART_TYPES],
  colors: [...DEFAULT_CHART_COLORS],
  showLegend: true,
  animations: true,
  defaultPeriod: 'monthly',
};
