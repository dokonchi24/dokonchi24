'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useLang } from '@/components/providers/LangProvider';
import { api } from '@/lib/api';
import type { PublicStore } from '@/lib/types';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { OpenBadge, StoreTypeBadge } from '@/components/shop/ShopBadges';

export default function ShopsPage() {
  const { t } = useLang();
  const [stores, setStores] = useState<PublicStore[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setStores(await api.publicShops.stores());
    } catch {
      setStores([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const needle = query.trim().toLowerCase();
  const visible = needle
    ? stores.filter(store => `${store.name} ${store.address ?? ''}`.toLowerCase().includes(needle))
    : stores;

  return (
    <div className="mx-auto max-w-2xl px-4 pb-10">
      <header className="flex items-center justify-between gap-3 py-5">
        <h1 className="text-xl font-semibold text-gray-900">{t('shop.title')}</h1>
        <LanguageSwitcher />
      </header>

      <input
        value={query}
        onChange={event => setQuery(event.target.value)}
        placeholder={t('shop.search')}
        className="mb-4 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
      />

      {loading ? (
        <div className="py-16 text-center text-sm text-gray-400">{t('common.loading')}</div>
      ) : visible.length === 0 ? (
        <div className="py-16 text-center text-sm text-gray-400">
          {stores.length === 0 ? t('shop.empty') : t('shop.nothingFound')}
        </div>
      ) : (
        <div className="space-y-2.5">
          {visible.map(store => (
            <Link
              key={store.id}
              href={`/shops/${store.id}`}
              className="block rounded-xl border border-gray-200 bg-white p-4 transition-colors active:bg-gray-50"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-lg font-medium text-gray-900">{store.name}</div>
                  {store.address && <div className="mt-0.5 text-sm text-gray-500">{store.address}</div>}
                </div>
                <OpenBadge openNow={store.openNow} />
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <StoreTypeBadge engine={store.engine} />
                {store.opensAt && store.closesAt && (
                  <span className="font-mono text-xs tabular-nums text-gray-400">
                    {store.opensAt.slice(0, 5)}–{store.closesAt.slice(0, 5)}
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
