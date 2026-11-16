'use client';

import { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type { Session, StoreEngine } from '@/lib/types';
import { getSession, saveSession, clearSession, getPlatformSession, rememberStore } from '@/lib/auth';

interface AuthContextValue {
  session: Session | null;
  login: (session: Session, destination?: string) => void;
  logout: () => void;
  updateStore: (storeId: string, storeName: string, storeEngine?: StoreEngine) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => getSession());
  const router = useRouter();

  const login = useCallback((s: Session, destination = '/pos') => {
    saveSession(s);
    setSession(s);
    router.push(destination);
  }, [router]);

  const logout = useCallback(() => {
    const returnToPlatform = Boolean(session?.platformAdmin && getPlatformSession());
    clearSession();
    setSession(null);
    router.push(returnToPlatform ? '/platform' : '/login');
  }, [router, session?.platformAdmin]);

  const updateStore = useCallback((storeId: string, storeName: string, storeEngine?: StoreEngine) => {
    setSession(prev => {
      if (!prev) return prev;
      const updated = { ...prev, storeId, storeName, storeEngine: storeEngine ?? prev.storeEngine };
      saveSession(updated);
      rememberStore(prev.userId, prev.accountId, storeId);
      return updated;
    });
  }, []);

  return (
    <AuthContext.Provider value={{ session, login, logout, updateStore }}>
      {children}
    </AuthContext.Provider>
  );
}

/** Сессия без падения вне провайдера — нужна словарю движка. */
export function useOptionalSession() {
  return useContext(AuthContext)?.session ?? null;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
