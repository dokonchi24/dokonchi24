'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLang } from '@/components/providers/LangProvider';
import { api } from '@/lib/api';
import type { PublicProduct, PublicStore } from '@/lib/types';
import { money, qty } from '@/lib/utils';
import { OpenBadge, StoreTypeBadge } from '@/components/shop/ShopBadges';

const PAGE_SIZE = 30;

export default function ShopPage() {
  const params = useParams<{ storeId: string }>();
  const storeId = params.storeId;
  const { t } = useLang();

  const [store, setStore] = useState<PublicStore | null>(null);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);

  const loadStore = useCallback(async () => {
    try {
      setStore(await api.publicShops.store(storeId));
    } catch {
      setMissing(true);
    }
  }, [storeId]);

  const loadProducts = useCallback(async (nextPage: number, search: string) => {
    setLoading(true);
    try {
      const result = await api.publicShops.products(storeId, search, nextPage, PAGE_SIZE);
      setProducts(current => (nextPage === 0 ? result.items : [...current, ...result.items]));
      setTotal(result.total);
      setPage(result.page);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadStore(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadStore]);

  // поиск с задержкой, чтобы не дёргать сервер на каждую букву
  useEffect(() => {
    const timer = window.setTimeout(() => { void loadProducts(0, query.trim()); }, 300);
    return () => window.clearTimeout(timer);
  }, [query, loadProducts]);

  if (missing) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-sm text-gray-500">{t('shop.nothingFound')}</p>
        <Link href="/shops" className="mt-4 inline-block text-sm font-medium text-indigo-600">
          {t('shop.backToList')}
        </Link>
      </div>
    );
  }

  const isParts = store?.engine === 'AUTO_PARTS';

  return (
    <div className="mx-auto max-w-2xl px-4 pb-10">
      <header className="py-4">
        <Link href="/shops" className="text-sm font-medium text-indigo-600">← {t('shop.backToList')}</Link>
      </header>

      {store && (
        <section className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl font-semibold text-gray-900">{store.name}</h1>
              {store.address && <p className="mt-0.5 text-sm text-gray-500">{store.address}</p>}
            </div>
            <OpenBadge openNow={store.openNow} />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StoreTypeBadge engine={store.engine} />
            {store.opensAt && store.closesAt ? (
              <span className="font-mono text-xs tabular-nums text-gray-400">
                {store.opensAt.slice(0, 5)}–{store.closesAt.slice(0, 5)}
              </span>
            ) : (
              <span className="text-xs text-gray-400">{t('shop.hoursUnknown')}</span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            {store.phone && (
              <a
                href={`tel:${store.phone}`}
                className="rounded-xl bg-indigo-600 px-4 py-3 text-center text-sm font-semibold text-white active:bg-indigo-700"
              >
                {t('shop.call')}
              </a>
            )}
            {store.latitude != null && store.longitude != null && (
              <a
                href={`https://maps.google.com/?q=${store.latitude},${store.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-gray-300 bg-white px-4 py-3 text-center text-sm font-semibold text-gray-700 active:bg-gray-50"
              >
                {t('shop.onMap')}
              </a>
            )}
          </div>
        </section>
      )}

      <h2 className="mt-6 mb-3 text-base font-medium text-gray-700">{t('shop.products')}</h2>

      <input
        value={query}
        onChange={event => setQuery(event.target.value)}
        placeholder={isParts ? t('shop.searchProducts') : t('shop.search')}
        className="mb-3 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
      />

      {loading && products.length === 0 ? (
        <div className="py-12 text-center text-sm text-gray-400">{t('common.loading')}</div>
      ) : products.length === 0 ? (
        <div className="py-12 text-center text-sm text-gray-400">{t('shop.nothingFound')}</div>
      ) : (
        <>
          <div className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white">
            {products.map(product => (
              <div key={product.productId} className="flex items-center gap-3 p-3.5">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-gray-900">{product.name}</div>
                  {(product.brand || product.partNumber) && (
                    <div className="font-mono text-xs tabular-nums text-gray-500">
                      {[product.brand, product.partNumber].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  {product.fitment && <div className="text-xs text-gray-400">{product.fitment}</div>}
                </div>
                <div className="flex-shrink-0 text-right">
                  <div className="font-mono text-sm font-semibold tabular-nums text-gray-900">{money(product.salePrice)}</div>
                  <div className={`text-xs ${product.inStock ? 'text-green-600' : 'text-red-500'}`}>
                    {product.inStock ? `${t('shop.inStock')} · ${qty(product.quantity)}` : t('shop.outOfStock')}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {products.length < total && (
            <button
              type="button"
              onClick={() => void loadProducts(page + 1, query.trim())}
              disabled={loading}
              className="mt-3 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-700 active:bg-gray-50 disabled:opacity-50"
            >
              {loading ? t('common.loading') : t('shop.showMore')}
            </button>
          )}
        </>
      )}
    </div>
  );
}
