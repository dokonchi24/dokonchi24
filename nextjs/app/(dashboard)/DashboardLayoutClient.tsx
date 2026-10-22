'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { Plan } from '@/lib/types';
import { daysUntil, formatDateOnly } from '@/lib/utils';
import { useAuth } from '@/components/providers/AuthProvider';
import { Sidebar } from '@/components/layout/Sidebar';
import { useEngine } from '@/hooks/useEngine';
import { useLang } from '@/components/providers/LangProvider';

/**
 * Предупреждение об истекающей подписке. Срок берётся из сессии, а она обновляется
 * только при входе — значит после автоматического понижения тарифа клиент увидит
 * «подписка закончилась» до следующего логина, что и требуется.
 */
function SubscriptionNotice({ plan, paidUntil }: { plan: Plan; paidUntil?: string | null }) {
  const { lang } = useLang();
  if (plan !== 'PRO' || !paidUntil) return null;
  const left = daysUntil(paidUntil);
  if (left > 7) return null;

  const date = formatDateOnly(paidUntil);
  const expired = left < 0;
  const text = expired
    ? { uz: `PRO obuna ${date} da tugadi. Tarif avtomatik FREE ga o‘tkazildi.`,
        ru: `Подписка PRO закончилась ${date}. Тариф автоматически переведён на FREE.`,
        en: `Your PRO subscription ended on ${date}. The plan was switched to FREE automatically.` }[lang]
    : { uz: `PRO obuna ${date} gacha amal qiladi (${left === 0 ? 'bugungi kun oxirgi' : `${left} kun qoldi`}).`,
        ru: `Подписка PRO действует до ${date} (${left === 0 ? 'сегодня последний день' : `осталось дней: ${left}`}).`,
        en: `Your PRO subscription runs until ${date} (${left === 0 ? 'today is the last day' : `${left} days left`}).` }[lang];

  return (
    <div className={`flex flex-col gap-2 border-b px-4 py-2 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 ${
      expired ? 'border-red-300 bg-red-50 text-red-900' : 'border-orange-300 bg-orange-50 text-orange-950'
    }`}>
      <span className="min-w-0">{text}</span>
      <Link href="/billing" className="self-start font-semibold underline underline-offset-2 sm:self-auto">
        {{ uz: 'Tarif', ru: 'Тариф', en: 'Billing' }[lang]}
      </Link>
    </div>
  );
}

export function DashboardLayoutClient({ children }: { children: React.ReactNode }) {
  const { session, logout } = useAuth();
  const engine = useEngine();
  const { lang, t } = useLang();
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
    <div className="flex h-dvh overflow-hidden" data-engine={engine.code} data-density={engine.density}>
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {session.platformAdmin && (
          <div className="flex flex-col gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="min-w-0">
              <span className="font-semibold">
                {{ uz: 'Platforma administratori', ru: 'Режим администратора', en: 'Administrator mode' }[lang]}
              </span>
              <span className="ml-2 text-amber-800">
                {session.accountName} · {session.storeName}
              </span>
            </div>
            <button onClick={logout} className="self-start font-semibold text-amber-900 underline underline-offset-2 sm:self-auto">
              {{ uz: 'Admin panelga qaytish', ru: 'Вернуться в admin panel', en: 'Return to admin panel' }[lang]}
            </button>
          </div>
        )}
        <SubscriptionNotice plan={session.plan} paidUntil={session.paidUntil} />
        <div className="lg:hidden flex items-center gap-3 px-4 py-3 bg-gray-900 text-white flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label={t('common.menu')}
            className="p-2 -ml-2 rounded-lg hover:bg-white/10"
          >
            <span className="text-xl leading-none">☰</span>
          </button>
          <span className="font-semibold text-sm truncate">{session.storeName}</span>
          {engine.label && engine.icon && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/70">
              <span aria-hidden="true">{engine.icon}</span>
              {engine.label[lang]}
            </span>
          )}
        </div>
        <main className="flex-1 min-h-0 overflow-auto min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
