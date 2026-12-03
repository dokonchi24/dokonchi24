'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useLang } from '@/components/providers/LangProvider';
import { api } from '@/lib/api';
import { formatDistance, useBuyerLocation } from '@/lib/geo';
import { clearSearchHistory, getSearchHistory, rememberSearch } from '@/lib/shop-prefs';
import { money, soum } from '@/lib/utils';
import type { BasketShop, PublicSearchHit, Suggestion } from '@/lib/types';
import { OpenBadge } from '@/components/shop/ShopBadges';
import { RowSkeleton } from '@/components/shop/Skeleton';

type Mode = 'products' | 'basket';

function SearchScreen() {
  const { t } = useLang();
  const params = useSearchParams();
  const { coords } = useBuyerLocation();

  const [mode, setMode] = useState<Mode>('products');
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [hits, setHits] = useState<PublicSearchHit[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  // ошибка запроса и «ничего не нашлось» — разные вещи, и раньше они сливались в одну надпись
  const [failed, setFailed] = useState(false);
  const [submitted, setSubmitted] = useState(params.get('q') ?? '');

  const [chips, setChips] = useState<string[]>([]);
  const [chipDraft, setChipDraft] = useState('');
  const [basketShops, setBasketShops] = useState<BasketShop[] | null>(null);
  const [basketBusy, setBasketBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setHistory(getSearchHistory()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  // подсказки на ввод — и для поиска товара, и для сбора списка
  useEffect(() => {
    const needle = (mode === 'products' ? query : chipDraft).trim();
    // запрос уже выполнен — подсказка с тем же названием висела бы над собственным результатом
    if (mode === 'products' && needle === submitted.trim()) {
      const reset = window.setTimeout(() => setSuggestions([]), 0);
      return () => window.clearTimeout(reset);
    }
    if (needle.length < 2) {
      const reset = window.setTimeout(() => setSuggestions([]), 0);
      return () => window.clearTimeout(reset);
    }
    const timer = window.setTimeout(() => {
      void api.publicShops.suggest(needle, coords, 8)
        .then(setSuggestions)
        // подсказки необязательны: их отсутствие не повод пугать человека
        .catch(() => setSuggestions([]));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [mode, query, chipDraft, coords, submitted]);

  // сам поиск запускается по выбранному запросу, а не на каждую букву
  useEffect(() => {
    if (mode !== 'products') return;
    const needle = submitted.trim();
    if (!needle) {
      const reset = window.setTimeout(() => setHits([]), 0);
      return () => window.clearTimeout(reset);
    }
    const timer = window.setTimeout(() => {
      setSearching(true);
      setFailed(false);
      void api.publicShops.search(needle, coords, 0, 30)
        .then(page => setHits(page.items))
        .catch(() => { setHits([]); setFailed(true); })
        .finally(() => setSearching(false));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [mode, submitted, coords]);

  const runSearch = useCallback((needle: string) => {
    setQuery(needle);
    setSubmitted(needle);
    setSuggestions([]);
    setHistory(rememberSearch(needle));
  }, []);

  function addChip(value: string) {
    const trimmed = value.trim();
    if (!trimmed || chips.includes(trimmed) || chips.length >= 15) return;
    setChips(current => [...current, trimmed]);
    setChipDraft('');
    setSuggestions([]);
    setBasketShops(null);
  }

  const searchBasket = useCallback(async () => {
    if (chips.length === 0) return;
    setBasketBusy(true);
    setFailed(false);
    try {
      const result = await api.publicShops.basket(chips, coords);
      setBasketShops(result.shops);
    } catch {
      setBasketShops([]);
      setFailed(true);
    } finally {
      setBasketBusy(false);
    }
  }, [chips, coords]);

  const showSuggestions = suggestions.length > 0;
  // пока запрос не отправлен, результатов нет и быть не может —
  // «ничего не найдено» под подсказками сбивало с толку сильнее всего
  const hasQuery = submitted.trim().length > 0;

  return (
    <div className="mx-auto max-w-2xl px-4">
      {/* строка поиска липкая: на длинном списке за ней не надо скроллить вверх */}
      <div className="sticky top-0 z-20 -mx-4 bg-gray-100 px-4 pb-2 pt-3">
        <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-gray-200 p-1">
          {(['products', 'basket'] as Mode[]).map(item => (
            <button
              key={item}
              type="button"
              onClick={() => setMode(item)}
              className={`min-h-10 rounded-lg px-2 text-sm font-medium transition-colors ${
                mode === item ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-700'
              }`}
            >
              {item === 'products' ? t('shop.tabProducts') : t('shop.tabBasket')}
            </button>
          ))}
        </div>

        {mode === 'products' ? (
          <input
            value={query}
            onChange={event => { setQuery(event.target.value); }}
            onKeyDown={event => { if (event.key === 'Enter') runSearch(query); }}
            autoFocus
            placeholder={t('shop.searchAnyProduct')}
            className="min-h-12 w-full rounded-xl border border-gray-300 bg-white px-4 text-base focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        ) : (
          <input
            value={chipDraft}
            onChange={event => setChipDraft(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ',') {
                event.preventDefault();
                addChip(chipDraft);
              }
            }}
            placeholder={t('shop.basketPlaceholder')}
            className="min-h-12 w-full rounded-xl border border-gray-300 bg-white px-4 text-base focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        )}
      </div>

      {/* подсказки из каталога: сразу видно, есть ли такое вообще и почём */}
      {showSuggestions && (
        <div className="mb-3 divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white">
          {suggestions.map(item => (
            <button
              key={item.name}
              type="button"
              onClick={() => (mode === 'products' ? runSearch(item.name) : addChip(item.name))}
              className="flex min-h-12 w-full items-center justify-between gap-3 px-3.5 text-left active:bg-gray-50"
            >
              <span className="min-w-0 truncate text-sm text-gray-900">{item.name}</span>
              <span className="shrink-0 font-mono text-xs tabular-nums text-gray-600">
                {t('shop.priceFrom')} {money(item.minPrice)} · {item.shopCount}
              </span>
            </button>
          ))}
        </div>
      )}

      {mode === 'basket' ? (
        <>
          <p className="mb-2 text-sm text-gray-600">{t('shop.basketHint')}</p>

          {chips.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {chips.map(chip => (
                <span
                  key={chip}
                  className="flex items-center gap-1 rounded-lg bg-indigo-50 py-1 pl-3 pr-1 text-sm text-indigo-700"
                >
                  {chip}
                  <button
                    type="button"
                    onClick={() => { setChips(current => current.filter(item => item !== chip)); setBasketShops(null); }}
                    aria-label={`${t('common.delete')} ${chip}`}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-indigo-500"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                      <path d="M6 6l12 12M18 6 6 18" />
                    </svg>
                  </button>
                </span>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => void searchBasket()}
            disabled={basketBusy || chips.length === 0}
            className="min-h-12 w-full rounded-xl bg-indigo-600 px-4 text-base font-semibold text-white active:bg-indigo-700 disabled:opacity-50"
          >
            {basketBusy ? t('common.loading') : `${t('shop.basketFind')} (${chips.length})`}
          </button>

          {failed && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-4 text-center">
              <p className="text-sm text-red-700">{t('shop.loadFailed')}</p>
              <button
                type="button"
                onClick={() => void searchBasket()}
                className="mt-2 min-h-10 rounded-lg border border-red-300 bg-white px-4 text-sm font-medium text-red-700"
              >
                {t('shop.retry')}
              </button>
            </div>
          )}

          {!failed && basketShops != null && (
            basketShops.length === 0 ? (
              <p className="py-12 text-center text-sm text-gray-600">{t('shop.nothingFound')}</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {basketShops.map(shop => (
                  <Link
                    key={shop.store.id}
                    href={`/shops/${shop.store.id}`}
                    className={`block rounded-xl border bg-white p-4 active:bg-gray-50 ${
                      shop.complete ? 'border-green-400' : 'border-gray-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-base font-medium text-gray-900">{shop.store.name}</div>
                        <div className="mt-0.5 text-xs text-gray-600">
                          {shop.complete
                            ? t('shop.basketComplete')
                            : `${shop.found.length} ${t('shop.basketOf')} ${chips.length}`}
                          {formatDistance(shop.distanceKm) ? ` · ${formatDistance(shop.distanceKm)}` : ''}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-mono text-base font-semibold tabular-nums text-gray-900">
                          {soum(shop.itemsAmount)}
                        </div>
                        <OpenBadge openNow={shop.store.openNow} />
                      </div>
                    </div>

                    <div className="mt-2 space-y-1">
                      {shop.found.map(line => (
                        <div key={line.query} className="flex justify-between gap-3 text-xs">
                          <span className="min-w-0 truncate text-gray-700">{line.name}</span>
                          <span className="shrink-0 font-mono tabular-nums text-gray-600">
                            {money(line.salePrice)}
                          </span>
                        </div>
                      ))}
                      {shop.missing.length > 0 && (
                        <div className="text-xs text-red-600">
                          {t('shop.basketMissing')}: {shop.missing.join(', ')}
                        </div>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )
          )}
        </>
      ) : !hasQuery ? (
        <>
          {history.length > 0 && !showSuggestions && (
            <>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-medium text-gray-700">{t('shop.recentSearches')}</h2>
                <button
                  type="button"
                  onClick={() => { clearSearchHistory(); setHistory([]); }}
                  className="min-h-9 px-2 text-xs font-medium text-gray-500"
                >
                  {t('common.delete')}
                </button>
              </div>
              <div className="mb-4 flex flex-wrap gap-1.5">
                {history.map(item => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => runSearch(item)}
                    className="min-h-9 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-700"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </>
          )}
          {!showSuggestions && (
            <p className="py-8 text-center text-sm text-gray-600">{t('shop.searchAnyProductHint')}</p>
          )}
        </>
      ) : searching && hits.length === 0 ? (
        <RowSkeleton />
      ) : failed ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-6 text-center">
          <p className="text-sm text-red-700">{t('shop.loadFailed')}</p>
          <button
            type="button"
            onClick={() => runSearch(submitted)}
            className="mt-2 min-h-10 rounded-lg border border-red-300 bg-white px-4 text-sm font-medium text-red-700"
          >
            {t('shop.retry')}
          </button>
        </div>
      ) : hits.length === 0 ? (
        <p className="py-12 text-center text-sm text-gray-600">{t('shop.nothingFound')}</p>
      ) : (
        <div className="space-y-2.5">
          {hits.map(hit => (
            <Link
              key={`${hit.store.id}-${hit.product.productId}`}
              href={`/shops/${hit.store.id}`}
              className="block rounded-xl border border-gray-200 bg-white p-4 active:bg-gray-50"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-gray-900">{hit.product.name}</div>
                  {(hit.product.brand || hit.product.partNumber) && (
                    <div className="font-mono text-xs tabular-nums text-gray-600">
                      {[hit.product.brand, hit.product.partNumber].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  {hit.product.fitment && (
                    <div className="text-xs text-gray-500">{hit.product.fitment}</div>
                  )}
                  <div className="mt-1 text-sm text-gray-700">{hit.store.name}</div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="font-mono text-sm font-semibold tabular-nums text-gray-900">
                    {money(hit.product.salePrice)}
                  </span>
                  <OpenBadge openNow={hit.store.openNow} />
                  {formatDistance(hit.distanceKm) && (
                    <span className="font-mono text-xs tabular-nums text-gray-500">
                      {formatDistance(hit.distanceKm)}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** useSearchParams требует Suspense: без него страница не соберётся в прод-режиме. */
export default function SearchPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-2xl px-4 py-6"><RowSkeleton /></div>}>
      <SearchScreen />
    </Suspense>
  );
}
