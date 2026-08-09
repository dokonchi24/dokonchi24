'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { Sidebar } from '@/components/layout/Sidebar';
import { useLang } from '@/components/providers/LangProvider';

export function DashboardLayoutClient({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const { t } = useLang();
  const router = useRouter();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (mounted && !session) {
      router.push('/login');
    }
  }, [mounted, session, router]);

  if (!mounted || !session) {
    return null;
  }

  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <div className="lg:hidden flex items-center gap-3 px-4 py-3 bg-gray-900 text-white flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label={t('common.menu')}
            className="p-2 -ml-2 rounded-lg hover:bg-white/10"
          >
            <span className="text-xl leading-none">☰</span>
          </button>
          <span className="font-semibold text-sm truncate">{session.storeName}</span>
        </div>
        <main className="flex-1 min-h-0 overflow-auto min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
