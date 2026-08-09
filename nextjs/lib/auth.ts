import type { PlatformSession, Session } from './types';

const SESSION_KEY = 'pos-session';
const PLATFORM_SESSION_KEY = 'platform-session';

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
