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

/**
 * Сколько дней осталось до даты (YYYY-MM-DD) по времени Ташкента.
 * 0 — последний день, отрицательное — дата уже прошла.
 */
export function daysUntil(isoDate: string): number {
  const today = new Date(Date.now() + TASHKENT_OFFSET_MS).toISOString().slice(0, 10);
  const diffMs = Date.parse(`${isoDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`);
  return Math.round(diffMs / 86_400_000);
}

export function shortId(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

/**
 * Телефон в узбекском формате по мере ввода: +998 90 123 45 67.
 * Без маски человек вводил как попало, а ошибку ловил только сервер.
 */
export function formatPhoneInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  const local = digits.startsWith('998') ? digits.slice(3) : digits;
  const parts = [local.slice(0, 2), local.slice(2, 5), local.slice(5, 7), local.slice(7, 9)]
    .filter(Boolean);
  return parts.length === 0 ? '+998 ' : `+998 ${parts.join(' ')}`;
}

/** Девять цифр после кода страны — ровно столько в узбекском мобильном. */
export function isPhoneComplete(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  const local = digits.startsWith('998') ? digits.slice(3) : digits;
  return local.length === 9;
}

/** Сумма с валютой — в итогах человек должен видеть, в чём считают. */
export function soum(value: number | string): string {
  return `${money(value)} so'm`;
}

/**
 * Телефон на кассе: середину скрываем. За спиной покупателя стоит очередь,
 * и его номер целиком на экране ей не нужен.
 */
export function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  const local = digits.startsWith('998') ? digits.slice(3) : digits;
  if (local.length < 7) return raw;
  return `+998 ${local.slice(0, 2)} ••• •• ${local.slice(-2)}`;
}
