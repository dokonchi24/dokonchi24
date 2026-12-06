'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLang } from '@/components/providers/LangProvider';
import type { TranslationKey } from '@/lib/i18n';

interface Tab {
  href: string;
  labelKey: TranslationKey;
  icon: 'home' | 'search' | 'receipts' | 'orders' | 'profile';
}

const TABS: Tab[] = [
  { href: '/shops', labelKey: 'tab.home', icon: 'home' },
  { href: '/search', labelKey: 'tab.search', icon: 'search' },
  // «Чеки» — то, за чем человек возвращается в приложение сам
  { href: '/receipts', labelKey: 'tab.receipts', icon: 'receipts' },
  { href: '/my-orders', labelKey: 'tab.orders', icon: 'orders' },
  { href: '/profile', labelKey: 'tab.profile', icon: 'profile' },
];

/** Иконки рисуем сами: тянуть ради пяти штук целую библиотеку незачем. */
function TabIcon({ icon, active }: { icon: Tab['icon']; active: boolean }) {
  const stroke = active ? 'currentColor' : 'currentColor';
  const common = {
    width: 22,
    height: 22,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke,
    strokeWidth: active ? 2 : 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (icon === 'home') {
    return <svg {...common}><path d="M3 10.5 12 3l9 7.5" /><path d="M5.5 9.5V21h13V9.5" /></svg>;
  }
  if (icon === 'search') {
    return <svg {...common}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>;
  }
  if (icon === 'receipts') {
    return <svg {...common}><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4" /><path d="M9 12h6M9 16h4" /></svg>;
  }
  if (icon === 'orders') {
    return <svg {...common}><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6" /></svg>;
  }
  return <svg {...common}><circle cx="12" cy="8" r="4" /><path d="M4.5 20c1.5-3.5 4.2-5 7.5-5s6 1.5 7.5 5" /></svg>;
}

/**
 * Нижняя навигация витрины. Именно она отличает приложение от сайта:
 * человек видит, куда можно пойти, не возвращаясь назад.
 */
export function ShopTabBar() {
  const { t } = useLang();
  const pathname = usePathname();

  return (
    <nav
      aria-label={t('tab.nav')}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex max-w-2xl">
        {TABS.map(tab => {
          const active = tab.href === '/shops'
            ? pathname === '/shops' || pathname.startsWith('/shops/')
            : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                active ? 'text-indigo-600' : 'text-gray-400'
              }`}
            >
              <TabIcon icon={tab.icon} active={active} />
              {t(tab.labelKey)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
