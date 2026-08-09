'use client';

import { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type { Session } from '@/lib/types';
import { getSession, saveSession, clearSession } from '@/lib/auth';

interface AuthContextValue {
  session: Session | null;
  login: (session: Session) => void;
  logout: () => void;
  updateStore: (storeId: string, storeName: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => getSession());
  const router = useRouter();

  const login = useCallback((s: Session) => {
    saveSession(s);
    setSession(s);
    router.push('/pos');
  }, [router]);

  const logout = useCallback(() => {
    clearSession();
    setSession(null);
    router.push('/login');
  }, [router]);

  const updateStore = useCallback((storeId: string, storeName: string) => {
    setSession(prev => {
      if (!prev) return prev;
      const updated = { ...prev, storeId, storeName };
      saveSession(updated);
      return updated;
    });
  }, []);

  return (
    <AuthContext.Provider value={{ session, login, logout, updateStore }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
