'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useLang } from '@/components/providers/LangProvider';
import { useAuth } from '@/components/providers/AuthProvider';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { StoreSwitcher } from '@/components/layout/StoreSwitcher';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { useEngine } from '@/hooks/useEngine';
import type { NavState } from '@/lib/types';

const ICONS: Record<string, ReactNode> = {
  pos: (
    <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
    </svg>
  ),
  products: (
    <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/>
      <polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>
    </svg>
  ),
  sales: (
    <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/>
      <path d="M16 10a4 4 0 0 1-8 0"/>
    </svg>
  ),
  orders: (
    <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path d="M9 3h6l1 3H8l1-3Z"/><rect x="3" y="6" width="18" height="15" rx="2"/><path d="m9 12 2 2 4-4"/>
    </svg>
  ),
  delivery: (
    <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path d="M1 3h12v13H1z"/><path d="M13 8h4l4 4v4h-8V8Z"/>
      <circle cx="5.5" cy="18.5" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/>
    </svg>
  ),
  customers: (
    <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
      <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  ),
  expenses: (
    <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>
      <line x1="12" y1="12" x2="12" y2="16"/><line x1="10" y1="14" x2="14" y2="14"/>
    </svg>
  ),
  analytics: (
    <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
      <line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>
    </svg>
  ),
  growth: (
    <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path d="M3 20h18"/><path d="m5 16 4-5 4 3 6-8"/><path d="M15 6h4v4"/>
    </svg>
  ),
  purchase: (
    <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/>
      <line x1="3" y1="6" x2="21" y2="6"/><path d="M12 10v6"/><path d="m9 13 3 3 3-3"/>
    </svg>
  ),
  assistant: (
    <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path d="M12 3a6 6 0 0 0-6 6v1a4 4 0 0 0-2 3.46V15a4 4 0 0 0 4 4h1"/>
      <path d="M12 3a6 6 0 0 1 6 6v1a4 4 0 0 1 2 3.46V15a4 4 0 0 1-4 4h-1"/>
      <path d="M9 12h.01M15 12h.01M9.5 15.5c1.5 1 3.5 1 5 0"/>
    </svg>
  ),
  settings: (
    <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>
  ),
  billing: (
    <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>
    </svg>
  ),
};

/** Реестр пунктов; состав и порядок для конкретного движка задаёт профиль. */
const navItems = [
  { href: '/pos',       icon: 'pos',       key: 'nav.pos'      as const },
  { href: '/products',  icon: 'products',  key: 'nav.products' as const },
  { href: '/sales',     icon: 'sales',     key: 'nav.sales'    as const },
  { href: '/orders',    icon: 'orders',    key: 'nav.orders'   as const },
  { href: '/delivery',  icon: 'delivery',  key: 'nav.delivery' as const },
  { href: '/customers', icon: 'customers', key: 'nav.customers'as const },
  { href: '/expenses',  icon: 'expenses',  key: 'nav.expenses' as const },
  { href: '/analytics', icon: 'analytics', key: 'nav.analytics'as const },
  { href: '/growth',    icon: 'growth',    key: 'nav.growth'   as const },
  { href: '/purchase',  icon: 'purchase',  key: 'nav.purchase' as const },
  { href: '/assistant', icon: 'assistant', key: 'nav.assistant' as const },
  { href: '/settings',  icon: 'settings',  key: 'nav.settings' as const },
  { href: '/billing',   icon: 'billing',   key: 'nav.billing'  as const },
] as const;

const SHOW_ALL_KEY = 'pos-show-all-nav';
const NAV_STATE_KEY = 'pos-nav-state';

/** Разделы, которые нужны всегда: без них магазин не работает в принципе. */
const CORE = ['/pos', '/products', '/sales', '/expenses', '/settings'];

/**
 * Нужен ли раздел этому магазину прямо сейчас.
 *
 * <p>Новому магазину незачем аналитика без продаж и доставка без витрины —
 * они прячутся под «Ещё», но никуда не деваются. Если состояние ещё не загружено,
 * показываем всё: лучше лишний пункт, чем пропавший.
 */
function sectionUnlocked(href: string, state: NavState | null): boolean {
  if (!state || CORE.includes(href)) return true;
  switch (href) {
    case '/analytics':
    case '/growth':
    case '/assistant':
      return state.sales > 0;
    case '/customers':
      return state.sales > 0;
    case '/orders':
    case '/purchase':
    case '/billing':
      return state.products > 0;
    case '/delivery':
      return state.storefrontPublished || state.activeDeliveryOrders > 0;
    default:
      return true;
  }
}

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { lang, t } = useLang();
  const engine = useEngine();
  const { session, logout } = useAuth();
  const [debtAlertCount, setDebtAlertCount] = useState(0);
  const [navState, setNavState] = useState<NavState | null>(null);
  const [showAllNav, setShowAllNav] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // Close the mobile drawer whenever the user navigates to a new page.
  useEffect(() => {
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Выбор владельца «показывать все разделы» и последнее известное состояние магазина:
  // читаем из localStorage сразу, чтобы меню не прыгало с короткого на полное при каждом заходе.
  useEffect(() => {
    const storeId = session?.storeId;
    if (!storeId) return;
    const timer = window.setTimeout(() => {
      try {
        setShowAllNav(localStorage.getItem(SHOW_ALL_KEY) === '1');
        const cached = localStorage.getItem(`${NAV_STATE_KEY}-${storeId}`);
        if (cached) setNavState(JSON.parse(cached) as NavState);
      } catch { /* приватный режим или заблокированное хранилище — переживём */ }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [session?.storeId]);

  // Настройку меняют в настройках — перестраиваем меню без перезагрузки страницы.
  useEffect(() => {
    const sync = () => {
      try {
        setShowAllNav(localStorage.getItem(SHOW_ALL_KEY) === '1');
      } catch { /* приватный режим */ }
    };
    window.addEventListener('pos-nav-pref', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('pos-nav-pref', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    if (!session?.accountId || !session.storeId) return;
    let cancelled = false;
    const storeId = session.storeId;
    api.navState.get(session.accountId, storeId, session.token)
      .then(state => {
        if (cancelled) return;
        setNavState(state);
        try {
          localStorage.setItem(`${NAV_STATE_KEY}-${storeId}`, JSON.stringify(state));
        } catch { /* не критично */ }
      })
      .catch(() => { /* меню переживёт: при неизвестном состоянии показываем всё */ });
    return () => { cancelled = true; };
  }, [pathname, session]);

  useEffect(() => {
    if (!session?.accountId || !session.storeId) return;
    let cancelled = false;
    api.debts.summary(session.accountId, session.storeId, session.token)
      .then(summary => {
        if (!cancelled) setDebtAlertCount(summary.dueSoonCount + summary.overdueCount);
      })
      .catch(() => { /* non-critical navigation badge */ });
    return () => { cancelled = true; };
  }, [pathname, session]);

  const allowedItems = engine.nav
    .map(href => navItems.find(item => item.href === href))
    .filter((item): item is (typeof navItems)[number] => item !== undefined)
    .filter(item => !['/assistant', '/growth'].includes(item.href)
      || session?.role === 'OWNER' || session?.role === 'MANAGER');

  const visibleItems = showAllNav || expanded
    ? allowedItems
    : allowedItems.filter(item => sectionUnlocked(item.href, navState));
  const hiddenCount = allowedItems.length - visibleItems.length;

  function badgeFor(href: string): number | null {
    if (href === '/customers' && debtAlertCount > 0) return debtAlertCount;
    if (href === '/delivery' && (navState?.activeDeliveryOrders ?? 0) > 0) {
      return navState!.activeDeliveryOrders;
    }
    return null;
  }

  return (
    <>
      {/* Mobile backdrop */}
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={cn(
          'flex flex-col text-white transition-transform duration-200 ease-out',
          'fixed inset-y-0 left-0 z-50 w-[280px] min-w-[280px] overflow-y-auto',
          'lg:static lg:translate-x-0 lg:min-h-screen',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
        style={{ background: 'var(--engine-bar, #1e1b4b)' }}
      >
        {/* Logo */}
        <div className="px-6 py-6 border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div
              className="flex items-center justify-center flex-shrink-0 bg-white"
              style={{ width: 34, height: 34, borderRadius: 9, padding: 3 }}
            >
              <Image src="/logo-mark.png" alt="Do'konchi 24" width={28} height={28} />
            </div>
            <div className="min-w-0">
              <div className="text-base font-bold text-white">Do&apos;konchi 24</div>
              <div className="text-xs truncate text-white/50">{session?.accountName}</div>
            </div>
          </div>
        </div>

        {/* Store badge / переключатель магазинов */}
        <StoreSwitcher />

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {visibleItems.map(item => {
            const active = pathname.startsWith(item.href);
            const badge = badgeFor(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm transition-colors border-l-2',
                  active
                    ? 'text-white font-semibold bg-indigo-500/25 border-indigo-400'
                    : 'font-medium text-white/55 border-transparent hover:text-white hover:bg-white/[0.06]'
                )}
              >
                <span className={cn('flex-shrink-0', active ? 'text-indigo-300' : 'text-white/45')}>
                  {ICONS[item.icon]}
                </span>
                {t(item.key)}
                {badge !== null && (
                  <span className="ml-auto min-w-5 rounded-full bg-amber-400 px-1.5 py-0.5 text-center text-[10px] font-bold text-amber-950">
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </Link>
            );
          })}

          {/* Свёрнутые разделы: ничего не удалено, просто пока не нужно */}
          {(hiddenCount > 0 || expanded) && !showAllNav && (
            <button
              type="button"
              onClick={() => setExpanded(v => !v)}
              className="mt-2 flex w-full items-center gap-3.5 border-t border-white/[0.08] px-4 pb-2.5 pt-3.5 text-sm font-medium text-white/35 transition-colors hover:text-white/70"
            >
              {expanded
                ? t('nav.less')
                : t('nav.more').replace('{n}', String(hiddenCount))}
              <span className="ml-auto text-xs">{expanded ? '▴' : '▾'}</span>
            </button>
          )}
        </nav>

        {/* Bottom */}
        <div className="px-3 py-4 space-y-3 border-t border-white/[0.08]">
          {/* Language toggle */}
          <LanguageSwitcher theme="dark" className="flex w-full [&>button]:flex-1" />

          {/* User info */}
          <div className="px-2">
            <div className="text-sm font-medium truncate text-white">{session?.name}</div>
            <div className="text-xs truncate text-white/40">{session?.email}</div>
          </div>

          {/* Logout */}
          <button
            onClick={logout}
            className="w-full flex items-center gap-3 text-left px-4 py-2.5 text-sm rounded-xl transition-colors text-white/45 hover:text-white hover:bg-white/[0.06]"
          >
            <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            {session?.platformAdmin
              ? { uz: 'Admin panelga qaytish', ru: 'Вернуться в admin panel', en: 'Return to admin panel' }[lang]
              : t('auth.logout')}
          </button>
        </div>
      </aside>
    </>
  );
}
