'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import { getCartSize } from '@/lib/cartGuard';
import { engineProfile } from '@/lib/engines';
import type { Store, StoreEngine } from '@/lib/types';
import { Modal } from '@/components/ui/Modal';

/** Опознавательный знак движка на плитке: по нему магазин узнают, не читая названия. */
const ENGINE_ICON: Record<StoreEngine, ReactNode> = {
  GROCERY: (
    <svg width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path d="M3 6h18l-2 12H5L3 6Z" /><path d="M8 6V4h8v2" /><path d="M9 11v4M15 11v4" />
    </svg>
  ),
  AUTO_PARTS: (
    <svg width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="3.2" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" />
    </svg>
  ),
  COFFEE: (
    <svg width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path d="M4 8h13v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Z" /><path d="M17 9h2a2 2 0 0 1 0 4h-2" /><path d="M8 3v2M12 3v2" />
    </svg>
  ),
  BOOKS: (
    <svg width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2V5Z" /><path d="M8 3v18" />
    </svg>
  ),
};

/**
 * Блок магазина в боковой панели. У кого магазин один (или он закреплён за человеком) —
 * рендерится ровно та же подпись, что была раньше: ни кнопки, ни стрелки.
 */
export function StoreSwitcher() {
  const { session, updateStore } = useAuth();
  const { t, lang } = useLang();
  const { show } = useNotice();
  const [stores, setStores] = useState<Store[]>([]);
  const [open, setOpen] = useState(false);

  const engine = engineProfile(session?.storeEngine);

  const load = useCallback(async () => {
    if (!session?.accountId || session.storeLocked) return;
    try {
      setStores(await api.stores.list(session.accountId, session.token));
    } catch {
      // список не обязателен: без него переключатель просто не появится
    }
  }, [session]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  if (!session?.storeName) return null;

  const canSwitch = !session.storeLocked && stores.length > 1;

  const label = (
    <>
      <div className="font-mono text-[10px] uppercase tracking-[0.2em] mb-1 text-white/35">{t('common.store')}</div>
      <div className="text-sm font-medium truncate text-white/85 flex items-center gap-2">
        <span className="w-1.5 h-1.5 rounded-full bg-green-400 flex-shrink-0" />
        {session.storeName}
      </div>
      {engine.label && engine.icon && (
        <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/70">
          <span aria-hidden="true">{engine.icon}</span>
          {engine.label[lang]}
        </div>
      )}
    </>
  );

  if (!canSwitch) {
    return <div className="px-6 py-3 border-b border-white/[0.08]">{label}</div>;
  }

  function choose(store: Store) {
    if (store.id === session?.storeId) { setOpen(false); return; }
    if (getCartSize() > 0 && !confirm(t('stores.cartNotEmpty'))) return;
    updateStore(store.id, store.name, store.engine);
    setOpen(false);
    show(`${t('stores.nowIn')} «${store.name}»`, 'success');
  }

  return (
    <>
      <div className="px-4 py-3 border-b border-white/[0.08]">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-left transition-colors hover:bg-white/15"
        >
          <div className="flex items-center gap-2.5">
            <span className="min-w-0 flex-1">{label}</span>
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" className="flex-shrink-0 text-white/55" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </div>
        </button>
      </div>

      {open && typeof document !== 'undefined' && createPortal(
          <Modal open onClose={() => setOpen(false)} title={t('stores.choose')} size="lg">
          <p className="mb-4 text-sm text-gray-500">{t('stores.chooseHint')}</p>
          <div className="space-y-2.5">
            {stores.map(store => {
              const current = store.id === session.storeId;
              const profile = engineProfile(store.engine);
              return (
                <button
                  key={store.id}
                  type="button"
                  onClick={() => choose(store)}
                  className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left transition-colors ${
                    current ? 'border-2 border-indigo-500 bg-indigo-50/40' : 'border-gray-200 bg-white hover:border-indigo-300'
                  }`}
                >
                  <span
                    className="flex h-13 w-13 flex-shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ background: profile.accent, height: 52, width: 52 }}
                    aria-hidden="true"
                  >
                    {ENGINE_ICON[store.engine]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-medium text-gray-900">{store.name}</span>
                    <span className="block text-sm text-gray-500">
                      {t(`engine.${store.engine}` as const)}
                      {store.address ? ` · ${store.address}` : ''}
                    </span>
                  </span>
                  {current && (
                    <span className="flex-shrink-0 rounded-lg bg-indigo-100 px-3 py-1.5 text-xs font-medium text-indigo-700">
                      {t('stores.lastUsed')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </Modal>,
        document.body,
      )}
    </>
  );
}
