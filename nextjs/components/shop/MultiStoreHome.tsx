'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLang } from '@/components/providers/LangProvider';
import { api } from '@/lib/api';
import { getBuyerSession } from '@/lib/auth';
import { formatDistance, useBuyerLocation, type Coords } from '@/lib/geo';
import {
  CITIES, cacheShops, cityByName, clearStoredCart, getCachedShops, getCity, getFavourites,
  getFilters, getPinnedStoreId, getStoredCart, nearestCity, saveFilters, setCity, toggleFavourite,
  type StoredCart,
} from '@/lib/shop-prefs';
import { money, soum } from '@/lib/utils';
import type { BuyerOrder, BuyerSession, PopularProduct, PublicStoreHit, StoreEngine } from '@/lib/types';
import { OpenBadge } from '@/components/shop/ShopBadges';
import { MapView, type MapPoint } from '@/components/shop/MapView';
import { ShopHeader } from '@/components/shop/ShopHeader';
import { BottomSheet } from '@/components/shop/BottomSheet';
import { ShopCardSkeleton, RowSkeleton } from '@/components/shop/Skeleton';

type EngineFilter = 'ALL' | StoreEngine;

/** Статусы, при которых заказ ещё в работе и его стоит показать на главной. */
const ACTIVE_STATUSES = new Set(['NEW', 'ACCEPTED', 'DELIVERING']);

/**
 * Главная со картой и списком магазинов. Включается, когда публичных магазинов
 * становится больше порога: карта, выбор города, фильтр по движку и
 * «популярное рядом» живут здесь и возвращаются сами.
 */
export function MultiStoreHome({ initialShops }: { initialShops: PublicStoreHit[] }) {
  const { t } = useLang();
  const router = useRouter();
  const { coords, status, requestDevice } = useBuyerLocation();

  const [city, setCityState] = useState<string>('');
  // список уже загружен на главной — выбирать между видами без него нельзя
  const [shops, setShops] = useState<PublicStoreHit[]>(initialShops);
  const [popular, setPopular] = useState<PopularProduct[]>([]);
  const [activeOrder, setActiveOrder] = useState<BuyerOrder | null>(null);
  const [lastOrder, setLastOrder] = useState<BuyerOrder | null>(null);
  const [buyer, setBuyer] = useState<BuyerSession | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [favourites, setFavourites] = useState<string[]>([]);
  const [cart, setCart] = useState<StoredCart | null>(null);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [engine, setEngine] = useState<EngineFilter>('ALL');
  const [loading, setLoading] = useState(initialShops.length === 0);
  const [fromCache, setFromCache] = useState(false);
  const [cityPicker, setCityPicker] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchArea, setSearchArea] = useState<{ lat: number; lon: number; radiusKm: number } | null>(null);
  const [areaFilter, setAreaFilter] = useState<{ lat: number; lon: number; radiusKm: number } | null>(null);
  const cardsRef = useRef<Record<string, HTMLElement | null>>({});

  // всё, что лежит в localStorage, читаем после гидрации
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setCityState(getCity() ?? CITIES[0].name);
      setPinnedId(getPinnedStoreId());
      setBuyer(getBuyerSession());
      setFavourites(getFavourites());
      setCart(getStoredCart());
      const filters = getFilters();
      setOnlyOpen(filters.onlyOpen);
      setEngine(filters.engine as EngineFilter);
      // первый кадр сразу из кэша — приложение открывается мгновенно,
      // а свежие данные приезжают следом и тихо заменяют список
      const cached = getCachedShops();
      if (cached) {
        setShops(cached);
        setLoading(false);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const center: Coords | null = useMemo(
    () => (areaFilter ? { lat: areaFilter.lat, lon: areaFilter.lon } : null)
      ?? coords ?? cityByName(city) ?? { lat: CITIES[0].lat, lon: CITIES[0].lon },
    [areaFilter, coords, city]
  );

  useEffect(() => {
    if (!coords) return;
    const timer = window.setTimeout(() => {
      const detected = nearestCity(coords.lat, coords.lon);
      setCityState(detected);
      setCity(detected);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [coords]);

  const load = useCallback(async () => {
    try {
      const probe = areaFilter ?? (coords ? { ...coords, radiusKm: undefined } : null);
      const list = await api.publicShops.stores(
        probe ? { lat: probe.lat, lon: probe.lon, radiusKm: areaFilter?.radiusKm } : null
      );
      setShops(list);
      setFromCache(false);
      if (!areaFilter) cacheShops(list);
    } catch {
      const cached = getCachedShops();
      setShops(current => (current.length > 0 ? current : cached ?? []));
      setFromCache(cached != null);
    } finally {
      setLoading(false);
    }
  }, [coords, areaFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void api.publicShops.popular(coords, 6).then(setPopular).catch(() => setPopular([]));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [coords]);

  useEffect(() => {
    if (!buyer) return;
    const timer = window.setTimeout(() => {
      void api.buyer.orders(buyer.token)
        .then(orders => {
          setActiveOrder(orders.find(order => ACTIVE_STATUSES.has(order.status)) ?? null);
          setLastOrder(orders[0] ?? null);
        })
        .catch(() => { setActiveOrder(null); setLastOrder(null); });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [buyer]);

  function updateFilters(next: Partial<{ onlyOpen: boolean; engine: EngineFilter }>) {
    const merged = { onlyOpen: next.onlyOpen ?? onlyOpen, engine: next.engine ?? engine };
    setOnlyOpen(merged.onlyOpen);
    setEngine(merged.engine);
    saveFilters({ onlyOpen: merged.onlyOpen, engine: merged.engine });
  }

  const visible = useMemo(() => {
    let list = shops;
    if (onlyOpen) list = list.filter(hit => hit.store.openNow === true);
    if (engine !== 'ALL') list = list.filter(hit => hit.store.engine === engine);
    // сначала избранные, затем тот, куда человек заходил последним, дальше по расстоянию
    const rank = (storeId: string) =>
      favourites.includes(storeId) ? 0 : storeId === pinnedId ? 1 : 2;
    return [...list].sort((left, right) => rank(left.store.id) - rank(right.store.id));
  }, [shops, onlyOpen, engine, favourites, pinnedId]);

  const mapPoints: MapPoint[] = useMemo(
    () => visible
      .filter(hit => hit.store.latitude != null && hit.store.longitude != null)
      .map(hit => ({
        id: hit.store.id,
        lat: Number(hit.store.latitude),
        lon: Number(hit.store.longitude),
        label: hit.store.name,
        caption: [
          formatDistance(hit.distanceKm),
          hit.store.openNow === true ? t('shop.open') : t('shop.closed'),
        ].filter(Boolean).join(' · '),
        accent: hit.store.openNow === true,
      })),
    [visible, t]
  );

  /** Метка на карте выбирает карточку и подкручивает к ней шторку. */
  function selectFromMap(storeId: string) {
    setSelectedId(storeId);
    cardsRef.current[storeId]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function onFavourite(storeId: string) {
    setFavourites(toggleFavourite(storeId));
  }

  return (
    <>
      {/* карта фоном на весь экран: список лежит поверх неё шторкой */}
      <div className="fixed inset-x-0 top-0 bottom-14">
        <MapView
          points={mapPoints}
          me={coords}
          center={center}
          selectedId={selectedId}
          zoom={coords ? 13 : 11}
          className="h-full w-full !rounded-none"
          freezeBounds={areaFilter != null}
          onPointClick={selectFromMap}
          onMoved={(moved, radiusKm) => setSearchArea({ ...moved, radiusKm })}
        />
      </div>

      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 mx-auto max-w-2xl px-4">
        <div className="pointer-events-auto rounded-b-2xl bg-white/95 px-3 pb-2 backdrop-blur">
          <ShopHeader city={city} onCityClick={() => setCityPicker(true)} />

          <button
            type="button"
            onClick={() => router.push('/search')}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-left"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="text-gray-500" aria-hidden="true">
              <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
            </svg>
            <span className="truncate text-base text-gray-500">{t('shop.searchShort')}</span>
          </button>

          {/* фильтры в одну строку с прокруткой — раньше они ломались на две */}
          <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
            <button
              type="button"
              onClick={() => updateFilters({ onlyOpen: !onlyOpen })}
              className={`min-h-9 shrink-0 rounded-lg px-3 text-xs font-medium ${
                onlyOpen ? 'bg-indigo-600 text-white' : 'border border-gray-300 bg-white text-gray-700'
              }`}
            >
              {t('shop.open')}
            </button>
            {(['ALL', 'GROCERY', 'AUTO_PARTS'] as EngineFilter[]).map(item => (
              <button
                key={item}
                type="button"
                onClick={() => updateFilters({ engine: item })}
                className={`min-h-9 shrink-0 rounded-lg px-3 text-xs font-medium ${
                  engine === item ? 'bg-indigo-600 text-white' : 'border border-gray-300 bg-white text-gray-700'
                }`}
              >
                {item === 'ALL' ? t('shop.allTypes') : t(`engine.${item}` as const)}
              </button>
            ))}
          </div>
        </div>

        {/* геолокация — иконкой на карте, а не кнопкой во всю ширину */}
        <div className="mt-2 flex items-start justify-between gap-2">
          <div className="pointer-events-auto">
            {searchArea && (
              <button
                type="button"
                onClick={() => { setAreaFilter(searchArea); setSearchArea(null); }}
                className="min-h-9 rounded-xl bg-gray-900/85 px-3 text-xs font-medium text-white backdrop-blur"
              >
                {t('shop.searchThisArea')}
              </button>
            )}
            {areaFilter && !searchArea && (
              <button
                type="button"
                onClick={() => setAreaFilter(null)}
                className="min-h-9 rounded-xl bg-white/90 px-3 text-xs font-medium text-gray-700 backdrop-blur"
              >
                {t('shop.resetArea')}
              </button>
            )}
          </div>
          {!coords && (
            <button
              type="button"
              onClick={requestDevice}
              disabled={status === 'asking'}
              aria-label={t('shop.useMyLocation')}
              className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border border-gray-300 bg-white text-indigo-600 shadow-sm disabled:opacity-50"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="12" cy="12" r="3.5" />
                <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <BottomSheet title={`${t('shop.nearest')} · ${visible.length}`}>
        {/* незавершённая корзина — самая обидная потеря, поэтому она сверху */}
        {cart && (
          <div className="mb-2.5 flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3">
            <Link href={`/shops/${cart.storeId}`} className="min-w-0">
              <div className="text-xs font-medium text-amber-700">{t('shop.cartWaiting')}</div>
              <div className="truncate text-sm text-gray-800">{cart.storeName}</div>
            </Link>
            <button
              type="button"
              onClick={() => { clearStoredCart(); setCart(null); }}
              className="min-h-9 shrink-0 rounded-lg px-2.5 text-xs font-medium text-gray-500"
            >
              {t('common.delete')}
            </button>
          </div>
        )}

        {activeOrder && (
          <Link
            href="/my-orders"
            className="mb-2.5 flex items-center justify-between gap-3 rounded-xl border border-indigo-300 bg-indigo-50 p-3"
          >
            <div className="min-w-0">
              <div className="text-xs font-medium text-indigo-700">
                {t(`delivery.status.${activeOrder.status}` as const)}
              </div>
              <div className="truncate text-sm text-gray-800">{activeOrder.storeName}</div>
            </div>
            <span className="shrink-0 font-mono text-sm tabular-nums text-gray-900">
              {money(activeOrder.totalAmount)}
            </span>
          </Link>
        )}

        {lastOrder && !activeOrder && (
          <Link
            href={`/shops/${lastOrder.storeId}`}
            className="mb-2.5 flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-3"
          >
            <div className="min-w-0">
              <div className="text-xs font-medium text-gray-500">{t('shop.repeatOrder')}</div>
              <div className="truncate text-sm text-gray-800">{lastOrder.storeName}</div>
            </div>
            <span className="shrink-0 font-mono text-sm tabular-nums text-gray-900">
              {money(lastOrder.totalAmount)}
            </span>
          </Link>
        )}

        {fromCache && (
          <p className="mb-2.5 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700">
            {t('shop.offlineList')}
          </p>
        )}

        {loading ? (
          <ShopCardSkeleton />
        ) : visible.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white px-5 py-8 text-center">
            <p className="text-sm text-gray-600">
              {shops.length === 0 ? t('shop.empty') : t('shop.nothingFound')}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {visible.map(hit => (
              <div
                key={hit.store.id}
                ref={node => { cardsRef.current[hit.store.id] = node; }}
                className={`rounded-xl border bg-white transition-colors ${
                  selectedId === hit.store.id ? 'border-indigo-400 ring-1 ring-indigo-200' : 'border-gray-200'
                }`}
              >
                <div className="flex items-stretch">
                  <Link href={`/shops/${hit.store.id}`} className="min-w-0 flex-1 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-base font-medium text-gray-900">
                        {hit.store.name}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        {formatDistance(hit.distanceKm) && (
                          <span className="font-mono text-xs tabular-nums text-gray-500">
                            {formatDistance(hit.distanceKm)}
                          </span>
                        )}
                        <OpenBadge openNow={hit.store.openNow} />
                      </span>
                    </div>

                    {/* показываем то, чем магазины различаются, а не одинаковые бейджи */}
                    <div className="mt-1 truncate text-xs text-gray-600">
                      {[
                        hit.store.address,
                        hit.deliveryMinutes != null
                          ? `${t('shop.deliveryIn')} ~${hit.deliveryMinutes} ${t('shop.minutesShort')}`
                          : null,
                        hit.deliveryEnabled
                          ? hit.deliveryFee > 0
                            ? `${t('shop.delivery')} ${money(hit.deliveryFee)}`
                            : t('shop.deliveryFree')
                          : t('shop.pickupOnly'),
                      ].filter(Boolean).join(' · ')}
                    </div>

                    {hit.store.minutesToClose != null && (
                      <div className="mt-1 text-xs font-medium text-amber-700">
                        {t('shop.closingSoon')} {hit.store.minutesToClose} {t('shop.minutesShort')}
                      </div>
                    )}
                  </Link>

                  <button
                    type="button"
                    onClick={() => onFavourite(hit.store.id)}
                    aria-label={t('shop.favourite')}
                    aria-pressed={favourites.includes(hit.store.id)}
                    className="flex w-12 shrink-0 items-center justify-center text-gray-300"
                  >
                    <svg
                      width="20" height="20" viewBox="0 0 24 24"
                      fill={favourites.includes(hit.store.id) ? '#4f46e5' : 'none'}
                      stroke={favourites.includes(hit.store.id) ? '#4f46e5' : 'currentColor'}
                      strokeWidth="1.8" aria-hidden="true"
                    >
                      <path d="M12 20s-7-4.4-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8c0 4.8-7 9.2-7 9.2Z" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <h2 className="mb-2 mt-5 text-sm font-medium text-gray-700">{t('shop.popularNearby')}</h2>
        {popular.length === 0 ? (
          loading ? <RowSkeleton count={3} /> : (
            <p className="rounded-xl border border-dashed border-gray-300 bg-white px-5 py-5 text-center text-sm text-gray-500">
              {t('shop.popularEmpty')}
            </p>
          )
        ) : (
          <div className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white">
            {popular.map(item => (
              <Link
                key={item.name}
                href={`/search?q=${encodeURIComponent(item.name)}`}
                className="flex min-h-12 items-center justify-between gap-3 p-3"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-gray-900">{item.name}</div>
                  <div className="text-xs text-gray-600">
                    {t('shop.shopsCount')} {item.shopCount}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-sm tabular-nums text-gray-900">
                  {t('shop.priceFrom')} {soum(item.minPrice)}
                </span>
              </Link>
            ))}
          </div>
        )}
      </BottomSheet>

      {cityPicker && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center">
          <div className="w-full max-w-md rounded-t-2xl bg-white p-5 sm:rounded-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">{t('shop.chooseCity')}</h2>
              <button
                type="button"
                onClick={() => setCityPicker(false)}
                className="min-h-11 rounded-lg px-3 text-sm font-medium text-gray-600"
              >
                {t('shop.close')}
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {CITIES.map(item => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => {
                    setCityState(item.name);
                    setCity(item.name);
                    setAreaFilter(null);
                    setCityPicker(false);
                  }}
                  className={`min-h-11 rounded-xl border px-4 text-sm font-medium ${
                    item.name === city
                      ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                      : 'border-gray-200 bg-white text-gray-700'
                  }`}
                >
                  {item.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
