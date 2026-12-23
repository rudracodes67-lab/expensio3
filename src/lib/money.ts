import { CurrencyConfig, SUPPORTED_CURRENCIES } from '../types';

export function getCurrencyConfig(code: string): CurrencyConfig {
  return (
    SUPPORTED_CURRENCIES.find((c) => c.code === code) ?? SUPPORTED_CURRENCIES[0]
  );
}

/**
 * Strictly parses a user-entered monetary string into exact integer minor units.
 * Rejects zero, negative values, scientific notation, NaN, Infinity, or excess decimals.
 */
export function parseAmountToMinor(
  raw: string,
  currencyCode: string
): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim().replace(/,/g, '');
  if (!trimmed) {
    return { ok: false, error: 'Please enter an amount.' };
  }
  if (trimmed.startsWith('-')) {
    return { ok: false, error: 'Amount must be greater than zero.' };
  }

  const config = getCurrencyConfig(currencyCode);
  const pattern =
    config.decimals === 0
      ? /^\d+$/
      : new RegExp(`^\\d+(?:\\.\\d{1,${config.decimals}})?$`);

  if (!pattern.test(trimmed)) {
    if (config.decimals === 0) {
      return {
        ok: false,
        error: `${config.code} does not support decimal amounts.`,
      };
    }
    return {
      ok: false,
      error: `Enter a valid number with up to ${config.decimals} decimal places.`,
    };
  }

  const [wholeStr, fracStr = ''] = trimmed.split('.');
  const paddedFrac = fracStr.padEnd(config.decimals, '0');
  const factor = Math.pow(10, config.decimals);

  // Use BigInt for overflow-free parsing before converting to safe integer
  const wholeBig = BigInt(wholeStr);
  const fracBig = config.decimals === 0 ? 0n : BigInt(paddedFrac);
  const totalBig = wholeBig * BigInt(factor) + fracBig;

  if (totalBig <= 0n) {
    return { ok: false, error: 'Amount must be greater than zero.' };
  }
  if (totalBig > BigInt(Number.MAX_SAFE_INTEGER)) {
    return { ok: false, error: 'Amount is too large.' };
  }

  return { ok: true, value: Number(totalBig) };
}

/**
 * Exact sum of integer minor currency units using BigInt accumulator.
 */
export function sumMinor(amounts: number[]): number {
  let total = 0n;
  for (const amt of amounts) {
    if (Number.isInteger(amt) && amt >= 0) {
      total += BigInt(amt);
    }
  }
  if (total > BigInt(Number.MAX_SAFE_INTEGER)) {
    return Number.MAX_SAFE_INTEGER;
  }
  return Number(total);
}

/**
 * Converts integer minor units to plain decimal input string (e.g. 120050 -> "1200.50").
 */
export function minorToInputString(amountMinor: number, currencyCode: string): string {
  const config = getCurrencyConfig(currencyCode);
  if (config.decimals === 0) {
    return String(Math.round(amountMinor));
  }
  const factor = Math.pow(10, config.decimals);
  const whole = Math.floor(amountMinor / factor);
  const frac = Math.abs(amountMinor % factor);
  if (frac === 0) {
    return String(whole);
  }
  return `${whole}.${String(frac).padStart(config.decimals, '0').replace(/0+$/, '')}`;
}

/**
 * Converts integer minor units to numeric major unit value for chart rendering only.
 */
export function minorToMajor(amountMinor: number, currencyCode: string): number {
  const config = getCurrencyConfig(currencyCode);
  if (config.decimals === 0) return amountMinor;
  return amountMinor / Math.pow(10, config.decimals);
}

/**
 * Formats integer minor units as a localized currency string.
 * Hides trailing ".00" for cleaner display when exact integer, unless forceDecimals is true.
 */
export function formatMoney(
  amountMinor: number,
  currencyCode: string,
  options?: { forceDecimals?: boolean; showSign?: boolean; compact?: boolean }
): string {
  const config = getCurrencyConfig(currencyCode);
  const isNegative = amountMinor < 0;
  const absMinor = Math.abs(amountMinor);
  const factor = Math.pow(10, config.decimals);
  const hasFraction = config.decimals > 0 && absMinor % factor !== 0;
  const major = absMinor / factor;

  const formatted = new Intl.NumberFormat(config.locale, {
    style: 'currency',
    currency: config.code,
    minimumFractionDigits: options?.forceDecimals || hasFraction ? config.decimals : 0,
    maximumFractionDigits: config.decimals,
    notation: options?.compact ? 'compact' : 'standard',
  }).format(major);

  if (isNegative) return `-${formatted}`;
  if (options?.showSign && absMinor > 0) return `+${formatted}`;
  return formatted;
}

/**
 * Calculates percentage share (0-100) rounded to 1 decimal place.
 */
export function calculateSharePercent(partMinor: number, totalMinor: number): number {
  if (totalMinor <= 0 || partMinor <= 0) return 0;
  return Math.round((partMinor / totalMinor) * 1000) / 10;
}

/**
 * Calculates month-over-month or period-over-period percentage change safely.
 * Returns null when previous period is 0 (avoiding division by zero / misleading infinity).
 */
export function calculatePercentChange(
  currentMinor: number,
  previousMinor: number
): number | null {
  if (previousMinor <= 0) {
    return currentMinor === 0 ? 0 : null;
  }
  const diff = currentMinor - previousMinor;
  return Math.round((diff / previousMinor) * 1000) / 10;
}
