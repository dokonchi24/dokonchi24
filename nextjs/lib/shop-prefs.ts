'use client';

import type { PublicProduct, PublicStoreHit } from './types';

const PINNED_KEY = 'shop-pinned-store';
const CACHED_SHOPS_KEY = 'shop-cached-stores';
const CITY_KEY = 'shop-city';
const FAVOURITES_KEY = 'shop-favourites';
const FILTERS_KEY = 'shop-filters';
const SEARCH_HISTORY_KEY = 'shop-search-history';
const CART_KEY = 'shop-cart';

/** Крупные города Узбекистана: выбор района, когда геолокации нет. */
export const CITIES: ReadonlyArray<{ name: string; lat: number; lon: number }> = [
  { name: 'Toshkent', lat: 41.311081, lon: 69.240562 },
  { name: 'Samarqand', lat: 39.654, lon: 66.9597 },
  { name: 'Namangan', lat: 40.9983, lon: 71.6726 },
  { name: 'Andijon', lat: 40.7821, lon: 72.3442 },
  { name: "Farg'ona", lat: 40.3864, lon: 71.7864 },
  { name: 'Buxoro', lat: 39.7681, lon: 64.4556 },
  { name: 'Nukus', lat: 42.4531, lon: 59.6103 },
  { name: 'Qarshi', lat: 38.8606, lon: 65.7847 },
];

function read<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // приватный режим или переполненное хранилище — просто не запомним
  }
}

/** Магазин, в который человек заходил последним: он почти всегда и нужен снова. */
export function getPinnedStoreId(): string | null {
  return read<string>(PINNED_KEY);
}

export function pinStore(storeId: string): void {
  write(PINNED_KEY, storeId);
}

/**
 * Последний удачный список магазинов. При плохой сети экран показывает его,
 * а не пустоту — заодно это единственный осмысленный офлайн у витрины.
 */
export function cacheShops(shops: PublicStoreHit[]): void {
  write(CACHED_SHOPS_KEY, { at: Date.now(), shops });
}

export function getCachedShops(): PublicStoreHit[] | null {
  const cached = read<{ at: number; shops: PublicStoreHit[] }>(CACHED_SHOPS_KEY);
  if (!cached || !Array.isArray(cached.shops) || cached.shops.length === 0) return null;
  return cached.shops;
}

export function getCity(): string | null {
  return read<string>(CITY_KEY);
}

export function setCity(name: string): void {
  write(CITY_KEY, name);
}

/** Ближайший к точке город — чтобы подписать шапку, когда координаты уже есть. */
export function nearestCity(lat: number, lon: number): string {
  let best = CITIES[0];
  let bestDistance = Number.MAX_VALUE;
  for (const city of CITIES) {
    const distance = (city.lat - lat) ** 2 + (city.lon - lon) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = city;
    }
  }
  return best.name;
}

export function cityByName(name: string | null): { lat: number; lon: number } | null {
  const found = CITIES.find(city => city.name === name);
  return found ? { lat: found.lat, lon: found.lon } : null;
}

/** Избранные магазины: закреплённый — это последний, а эти человек выбрал сам. */
export function getFavourites(): string[] {
  return read<string[]>(FAVOURITES_KEY) ?? [];
}

export function toggleFavourite(storeId: string): string[] {
  const current = getFavourites();
  const next = current.includes(storeId)
    ? current.filter(id => id !== storeId)
    : [...current, storeId];
  write(FAVOURITES_KEY, next);
  return next;
}

export interface ShopFilters {
  onlyOpen: boolean;
  engine: string;
}

/** Фильтры переживают выход с экрана: иначе их приходится ставить заново каждый раз. */
export function getFilters(): ShopFilters {
  return read<ShopFilters>(FILTERS_KEY) ?? { onlyOpen: false, engine: 'ALL' };
}

export function saveFilters(filters: ShopFilters): void {
  write(FILTERS_KEY, filters);
}

export function getSearchHistory(): string[] {
  return read<string[]>(SEARCH_HISTORY_KEY) ?? [];
}

/** Последние запросы — самое полезное, что может быть на пустом экране поиска. */
export function rememberSearch(query: string): string[] {
  const trimmed = query.trim();
  if (trimmed.length < 2) return getSearchHistory();
  const next = [trimmed, ...getSearchHistory().filter(item => item !== trimmed)].slice(0, 8);
  write(SEARCH_HISTORY_KEY, next);
  return next;
}

export function clearSearchHistory(): void {
  write(SEARCH_HISTORY_KEY, []);
}

export interface StoredCart {
  storeId: string;
  storeName: string;
  lines: Array<{ product: PublicProduct; quantity: number }>;
}

/**
 * Корзина переживает уход с экрана магазина. Раньше она жила в состоянии страницы,
 * и человек терял её, просто заглянув на главную.
 */
export function getStoredCart(): StoredCart | null {
  const cart = read<StoredCart>(CART_KEY);
  if (!cart || !Array.isArray(cart.lines) || cart.lines.length === 0) return null;
  return cart;
}

export function storeCart(cart: StoredCart): void {
  if (cart.lines.length === 0) {
    clearStoredCart();
    return;
  }
  write(CART_KEY, cart);
}

export function clearStoredCart(): void {
  try {
    localStorage.removeItem(CART_KEY);
  } catch {
    // нечего убирать
  }
}
