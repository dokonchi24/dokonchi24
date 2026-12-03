import { api } from './api';
import type { BuyerSession, PlatformSession, Session } from './types';

const SESSION_KEY = 'pos-session';
const LAST_STORE_KEY = 'pos-last-store';
const PLATFORM_SESSION_KEY = 'platform-session';
const BUYER_SESSION_KEY = 'buyer-session';

export function getSession(): Session | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

/** Запоминаем, в каком магазине человек работал последним — чтобы вход открывал его же. */
export function rememberStore(userId: string, accountId: string, storeId: string): void {
  try {
    localStorage.setItem(LAST_STORE_KEY, JSON.stringify({ userId, accountId, storeId }));
  } catch {
    // приватный режим или переполненное хранилище — просто забудем
  }
}

function readRememberedStore(): { userId: string; accountId: string; storeId: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LAST_STORE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Подставляет в сессию магазин, в котором человек работал в прошлый раз.
 * Магазин проверяется по списку с сервера: если он удалён или доступ закрыт —
 * остаётся тот, что выдал бэкенд, иначе вход упёрся бы в 403.
 */
export async function applyPreferredStore(session: Session): Promise<Session> {
  const remembered = readRememberedStore();
  if (
    session.storeLocked
    || !remembered
    || remembered.userId !== session.userId
    || remembered.accountId !== session.accountId
    || remembered.storeId === session.storeId
  ) {
    return session;
  }
  try {
    const stores = await api.stores.list(session.accountId, session.token);
    const target = stores.find(store => store.id === remembered.storeId);
    if (!target) return session;
    return { ...session, storeId: target.id, storeName: target.name, storeEngine: target.engine };
  } catch {
    return session;
  }
}

export function isOwnerOrManager(session: Session | null): boolean {
  return session?.role === 'OWNER' || session?.role === 'MANAGER';
}

export function getPlatformSession(): PlatformSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PLATFORM_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function savePlatformSession(session: PlatformSession): void {
  localStorage.setItem(PLATFORM_SESSION_KEY, JSON.stringify(session));
}

export function clearPlatformSession(): void {
  localStorage.removeItem(PLATFORM_SESSION_KEY);
}

/**
 * Сессия покупателя приложения. Отдельный ключ: покупатель и сотрудник —
 * разные люди с разными токенами, и выход одного не должен трогать другого.
 */
export function getBuyerSession(): BuyerSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(BUYER_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveBuyerSession(session: BuyerSession): void {
  localStorage.setItem(BUYER_SESSION_KEY, JSON.stringify(session));
}

export function clearBuyerSession(): void {
  localStorage.removeItem(BUYER_SESSION_KEY);
}
