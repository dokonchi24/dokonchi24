import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;

// Intl может использовать разные разделители в Node.js и браузере даже при
// одинаковой локали. Собственное форматирование гарантирует идентичный SSR/CSR.
function formatNumber(value: number | string, maximumFractionDigits: number): string {
  const parsed = Number(value);
  const safe = Number.isFinite(parsed) ? parsed : 0;
  const factor = 10 ** maximumFractionDigits;
  const rounded = Math.round((safe + Number.EPSILON) * factor) / factor;
  const negative = rounded < 0;
  const [integer, fraction = ''] = Math.abs(rounded).toFixed(maximumFractionDigits).split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  const trimmedFraction = fraction.replace(/0+$/, '');
  return `${negative ? '-' : ''}${grouped}${trimmedFraction ? `.${trimmedFraction}` : ''}`;
}

export function money(value: number | string): string {
  return formatNumber(value, 0);
}

export function qty(value: number | string, unit?: string): string {
  const formatted = formatNumber(value, 3);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function formatDate(date: string | Date): string {
  const shifted = new Date(new Date(date).getTime() + TASHKENT_OFFSET_MS);
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const year = shifted.getUTCFullYear();
  const hours = String(shifted.getUTCHours()).padStart(2, '0');
  const minutes = String(shifted.getUTCMinutes()).padStart(2, '0');
  return `${day}.${month}.${year}, ${hours}:${minutes}`;
}

export function formatDateOnly(date: string | Date): string {
  const shifted = new Date(new Date(date).getTime() + TASHKENT_OFFSET_MS);
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${shifted.getUTCFullYear()}`;
}

export function shortId(id: string): string {
  return id.slice(0, 8).toUpperCase();
}
