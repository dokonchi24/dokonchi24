'use client';

import { createContext, useContext, useState, ReactNode, useCallback } from 'react';
import { cn } from '@/lib/utils';

type NoticeType = 'success' | 'error' | 'warning' | 'info';

interface NoticeValue {
  show: (message: string, type?: NoticeType) => void;
  hide: () => void;
}

const NoticeContext = createContext<NoticeValue | null>(null);

export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<{ message: string; type: NoticeType } | null>(null);

  const show = useCallback((message: string, type: NoticeType = 'info') => {
    setNotice({ message, type });
    setTimeout(() => setNotice(null), 4000);
  }, []);

  const hide = useCallback(() => setNotice(null), []);

  const colors: Record<NoticeType, string> = {
    success: 'bg-green-50 border-green-200 text-green-800',
    error: 'bg-red-50 border-red-200 text-red-800',
    warning: 'bg-yellow-50 border-yellow-200 text-yellow-800',
    info: 'bg-indigo-50 border-indigo-200 text-indigo-800',
  };

  return (
    <NoticeContext.Provider value={{ show, hide }}>
      {children}
      {notice && (
        <div className="fixed top-4 right-4 z-50 max-w-sm">
          <div className={cn('flex items-start gap-3 px-4 py-3 rounded-lg border shadow-sm text-sm', colors[notice.type])}>
            <span className="flex-1">{notice.message}</span>
            <button onClick={hide} className="opacity-60 hover:opacity-100 text-base leading-none">×</button>
          </div>
        </div>
      )}
    </NoticeContext.Provider>
  );
}

export function useNotice() {
  const ctx = useContext(NoticeContext);
  if (!ctx) throw new Error('useNotice must be used within NoticeProvider');
  return ctx;
}
