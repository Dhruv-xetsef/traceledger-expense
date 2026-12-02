import type { FxRate } from '../types';

export const DEFAULT_FX_RATES: FxRate[] = [
  { currency: 'USD', symbol: '$', name: 'US Dollar', ratePerUSD: 1, updatedAt: '2026-12-01' },
  { currency: 'INR', symbol: '₹', name: 'Indian Rupee', ratePerUSD: 84.5, updatedAt: '2026-12-01' },
  { currency: 'EUR', symbol: '€', name: 'Euro', ratePerUSD: 0.94, updatedAt: '2026-12-01' },
  { currency: 'GBP', symbol: '£', name: 'British Pound', ratePerUSD: 0.79, updatedAt: '2026-12-01' },
  { currency: 'AED', symbol: 'د.إ', name: 'UAE Dirham', ratePerUSD: 3.67, updatedAt: '2026-12-01' },
  { currency: 'SGD', symbol: 'S$', name: 'Singapore Dollar', ratePerUSD: 1.34, updatedAt: '2026-12-01' },
  { currency: 'JPY', symbol: '¥', name: 'Japanese Yen', ratePerUSD: 152.4, updatedAt: '2026-12-01' },
  { currency: 'CAD', symbol: 'C$', name: 'Canadian Dollar', ratePerUSD: 1.40, updatedAt: '2026-12-01' },
  { currency: 'AUD', symbol: 'A$', name: 'Australian Dollar', ratePerUSD: 1.54, updatedAt: '2026-12-01' },
];

export function getCurrencySymbol(currency: string, rates: FxRate[]): string {
  return rates.find((r) => r.currency === currency)?.symbol ?? '$';
}

export function getFxMultiplier(fromCurrency: string, toCurrency: string, rates: FxRate[]): number {
  if (fromCurrency === toCurrency) return 1;
  const from = rates.find((r) => r.currency === fromCurrency)?.ratePerUSD ?? 1;
  const to = rates.find((r) => r.currency === toCurrency)?.ratePerUSD ?? 1;
  if (from <= 0) return 1;
  return to / from;
}

export function formatMoney(
  amount: number,
  currency: string,
  rates: FxRate[],
  privacyBlur = false,
  compact = false
): string {
  const sym = getCurrencySymbol(currency, rates);
  if (privacyBlur) return `${sym} ••••`;
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (compact && abs >= 1000) {
    const k = abs >= 1000000 ? `${(abs / 1000000).toFixed(1)}M` : `${(abs / 1000).toFixed(1)}k`;
    return `${sign}${sym}${k}`;
  }
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: abs % 1 === 0 ? 1 : 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${sym}${formatted}`;
}
