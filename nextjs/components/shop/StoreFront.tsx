'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useLang } from '@/components/providers/LangProvider';
import { api } from '@/lib/api';
import { getBuyerSession } from '@/lib/auth';
import type { BuyerSession, PublicProduct, PublicStoreHit } from '@/lib/types';
import { money, soum } from '@/lib/utils';
import { formatDistance, useBuyerLocation, walkingMinutes } from '@/lib/geo';
import { StoreTypeBadge } from '@/components/shop/ShopBadges';
import { DeliveryCart, type CartLine } from '@/components/shop/DeliveryCart';
import { MapView } from '@/components/shop/MapView';
import { ProductRequestDialog } from '@/components/shop/ProductRequestDialog';
import { SlotCardView } from '@/components/shop/SlotCardView';
import { RowSkeleton } from '@/components/shop/Skeleton';
import { clearStoredCart, getStoredCart, pinStore, storeCart } from '@/lib/shop-prefs';
import { orderCapOf, stockLevelOf } from '@/lib/catalog';

const PAGE_SIZE = 30;

/** Телефон в ссылку чата: wa.me принимает только цифры. */
function chatLink(phone: string): string {
  return `https://wa.me/${phone.replace(/\D/g, '')}`;
}

/** Пеший маршрут в карты телефона: в приложении открывается нативная навигация. */
function walkRouteLink(lat: number, lon: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking`;
}

interface Props {
  storeId: string;
  /**
   * Витрина этого магазина служит главным экраном: пока публичных магазинов
   * мало, человек попадает сюда сразу, и ссылки «назад к списку» ему некуда вести.
   */
  asHome?: boolean;
}

/**
 * Витрина одного магазина: товары, часы работы, самовывоз и доставка.
 * Тот же экран работает и отдельной страницей магазина, и главной, когда
 * публичный магазин всего один.
 */
export function StoreFront({ storeId, asHome = false }: Props) {
  const { t } = useLang();

  const { coords, status, requestDevice } = useBuyerLocation();
  const [shop, setShop] = useState<PublicStoreHit | null>(null);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [buyer, setBuyer] = useState<BuyerSession | null>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [shared, setShared] = useState(false);

  const store = shop?.store ?? null;

  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0);

  function addToCart(product: PublicProduct) {
    setCart(current => {
      const existing = current.find(line => line.product.productId === product.productId);
      if (!existing) {
        return [...current, { product, quantity: 1 }];
      }
      // больше, чем лежит на остатке, заказать нельзя — сервер такой заказ всё равно отклонит
      if (existing.quantity + 1 > orderCapOf(product)) {
        return current;
      }
      return current.map(line =>
        line.product.productId === product.productId
          ? { ...line, quantity: line.quantity + 1 }
          : line
      );
    });
  }

  /** Сколько этого товара уже лежит в корзине — для счётчика в карточке. */
  function inCart(productId: string): number {
    return cart.find(line => line.product.productId === productId)?.quantity ?? 0;
  }

  function changeQuantity(productId: string, quantity: number) {
    setCart(current =>
      quantity <= 0
        ? current.filter(line => line.product.productId !== productId)
        : current.map(line => (line.product.productId === productId ? { ...line, quantity } : line))
    );
  }

  const loadStore = useCallback(async () => {
    try {
      setShop(await api.publicShops.store(storeId, coords));
    } catch {
      setMissing(true);
    }
  }, [storeId, coords]);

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

  useEffect(() => {
    const timer = window.setTimeout(() => setBuyer(getBuyerSession()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  // магазин, в котором человек побывал, становится «вашим» на главной
  useEffect(() => {
    const timer = window.setTimeout(() => pinStore(storeId), 0);
    return () => window.clearTimeout(timer);
  }, [storeId]);

  // корзина этого магазина восстанавливается: уход на главную её больше не стирает
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const stored = getStoredCart();
      if (stored && stored.storeId === storeId) {
        setCart(stored.lines);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storeId]);

  // и сохраняется при каждом изменении
  useEffect(() => {
    if (!store) return;
    const timer = window.setTimeout(() => {
      if (cart.length === 0) {
        const stored = getStoredCart();
        if (stored && stored.storeId === storeId) clearStoredCart();
        return;
      }
      storeCart({ storeId, storeName: store.name, lines: cart });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [cart, store, storeId]);

  /** Ссылка на витрину публичная и работает без входа — магазины сами её рассылают. */
  async function share() {
    const url = `${window.location.origin}/shops/${storeId}`;
    const title = store?.name ?? "Do'konchi";
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShared(true);
      window.setTimeout(() => setShared(false), 2000);
    } catch {
      // человек закрыл системное окно «поделиться» — это не ошибка
    }
  }

  // поиск с задержкой, чтобы не дёргать сервер на каждую букву
  useEffect(() => {
    const timer = window.setTimeout(() => { void loadProducts(0, query.trim()); }, 300);
    return () => window.clearTimeout(timer);
  }, [query, loadProducts]);

  if (missing) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-sm text-gray-500">{t('shop.nothingFound')}</p>
        {!asHome && (
          <Link href="/shops" className="mt-4 inline-block text-sm font-medium text-indigo-600">
            {t('shop.backToList')}
          </Link>
        )}
      </div>
    );
  }

  const isParts = store?.engine === 'AUTO_PARTS';
  const distance = formatDistance(shop?.distanceKm ?? null);
  const walk = walkingMinutes(shop?.distanceKm);
  // в зоне или нет — решается по радиусу магазина; без координат вопрос не стоит
  const inZone = shop?.distanceKm != null && shop.deliveryRadiusKm != null
    ? shop.distanceKm <= shop.deliveryRadiusKm
    : null;

  return (
    <div className="mx-auto max-w-2xl pb-10">
      {/* Шапка магазина. Вместо карты — одна строка о месте: сколько идти,
          как дойти и попадает ли человек в зону доставки. */}
      <header className="bg-indigo-900 px-4 pb-5 pt-4 text-white">
        {!asHome && (
          <Link href="/shops" className="text-[13px] font-medium leading-[18px] text-indigo-200">
            ← {t('shop.backToList')}
          </Link>
        )}

        <div className={`flex items-start justify-between gap-3 ${asHome ? '' : 'mt-3'}`}>
          <div className="min-w-0">
            <h1 className="truncate text-[17px] font-semibold leading-6">{store?.name ?? ' '}</h1>
            <p className="mt-1 text-[13px] leading-[18px] text-indigo-200">
              {[
                store?.openNow === false
                  ? store.opensAt
                    ? `${t('shop.closed')} · ${t('shop.opensAt')} ${store.opensAt.slice(0, 5)}`
                    : t('shop.closed')
                  : store?.closesAt
                    ? `${t('shop.openUntil')} ${store.closesAt.slice(0, 5)}`
                    : null,
                distance,
              ].filter(Boolean).join(' · ') || ' '}
            </p>
          </div>
          {store && <StoreTypeBadge engine={store.engine} />}
        </div>

        {/* условия получения заказа — видны до того, как он соберёт корзину */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {shop?.deliveryEnabled && (
            <span className="rounded-full bg-white/15 px-3 py-1 text-[12px] font-medium leading-4">
              {[
                t('shop.delivery'),
                shop.deliveryMinutes != null ? `~${shop.deliveryMinutes} ${t('shop.minutesShort')}` : null,
                shop.deliveryFee > 0 ? money(shop.deliveryFee) : t('shop.deliveryFree'),
              ].filter(Boolean).join(' · ')}
            </span>
          )}
          {shop?.pickupEnabled && (
            <span className="rounded-full bg-white/15 px-3 py-1 text-[12px] font-medium leading-4">
              {t('shop.pickup')}
            </span>
          )}
          {shop?.freeDeliveryFrom != null && (
            <span className="text-[12px] leading-4 text-indigo-200">
              {t('shop.freeFrom')} {money(shop.freeDeliveryFrom)}
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-[18px] text-indigo-100">
          {walk != null && <span>{walk} {t('shop.walkMinutes')}</span>}
          {inZone === true && (
            <span>
              {t('shop.inZone')}
              {shop?.deliveryMinutes != null
                ? ` · ${t('shop.deliveryIn')} ~${shop.deliveryMinutes} ${t('shop.minutesShort')}`
                : ''}
            </span>
          )}
          {inZone === false && (
            <span>
              {t('shop.outOfZone')}
              {shop?.pickupEnabled ? `, ${t('shop.canPickup')}` : ''}
            </span>
          )}
          {store?.latitude != null && store.longitude != null && (
            <a
              href={walkRouteLink(Number(store.latitude), Number(store.longitude))}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-white underline underline-offset-2"
            >
              {t('shop.howToGet')}
            </a>
          )}
        </div>

        {/* геолокацию просим мягко и отдельной строкой: без неё экран работает,
            просто не показывает расстояние и зону доставки */}
        {!coords && (
          <button
            type="button"
            onClick={requestDevice}
            disabled={status === 'asking'}
            className="mt-2 min-h-11 text-[13px] font-medium leading-[18px] text-white underline underline-offset-2 disabled:opacity-50"
          >
            {t('shop.useMyLocation')}
          </button>
        )}
      </header>

      <div className="px-4">
        {/* поиск по магазину — первое, что человек видит под шапкой */}
        <div className="-mt-5">
          <input
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder={isParts ? t('shop.searchProducts') : t('shop.searchInStore')}
            className="w-full rounded-[14px] border border-gray-200 bg-white px-4 py-3 text-base shadow-lg focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        </div>

        {/* слот: одно место под поиском, где лежит самое важное про этого человека */}
        <div className="mt-4">
          <SlotCardView storeId={storeId} buyer={buyer} onSignedIn={setBuyer} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {store?.phone && (
            <a
              href={`tel:${store.phone}`}
              className="min-h-11 rounded-xl bg-indigo-600 px-4 py-3 text-center text-sm font-semibold text-white active:bg-indigo-700"
            >
              {t('shop.call')}
            </a>
          )}
          {store?.phone && (
            <a
              href={chatLink(store.phone)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-11 rounded-xl border border-gray-300 bg-white px-4 py-3 text-center text-sm font-semibold text-gray-700 active:bg-gray-50"
            >
              {t('shop.chat')}
            </a>
          )}
          <button
            type="button"
            onClick={() => void share()}
            className="min-h-11 rounded-xl border border-gray-300 bg-white px-4 py-3 text-center text-sm font-semibold text-gray-700 active:bg-gray-50"
          >
            {shared ? t('shop.linkCopied') : t('shop.share')}
          </button>
          {store?.latitude != null && store.longitude != null && (
            <button
              type="button"
              onClick={() => setMapOpen(value => !value)}
              className="min-h-11 rounded-xl border border-gray-300 bg-white px-4 py-3 text-center text-sm font-semibold text-gray-700 active:bg-gray-50"
            >
              {mapOpen ? t('shop.hideMap') : t('shop.onMap')}
            </button>
          )}
        </div>

        {store?.openNow === false && (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {t('shop.closedNowWarning')}
            {store.opensAt ? ` ${t('shop.opensAt')} ${store.opensAt.slice(0, 5)}` : ''}
          </p>
        )}

        {/* карта остаётся доступной кнопкой — просто она больше не встречает человека */}
        {mapOpen && store?.latitude != null && store.longitude != null && (
          <div className="mt-3">
            <MapView
              points={[{
                id: store.id,
                lat: Number(store.latitude),
                lon: Number(store.longitude),
                label: store.name,
                caption: store.address ?? undefined,
                accent: true,
              }]}
              me={coords}
              center={{ lat: Number(store.latitude), lon: Number(store.longitude) }}
              zoom={15}
              className="h-56 w-full"
            />
          </div>
        )}

        <h2 className="mb-3 mt-6 text-base font-medium text-gray-700">{t('shop.products')}</h2>

        {loading && products.length === 0 ? (
          <RowSkeleton />
        ) : products.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white px-5 py-8 text-center">
            <p className="text-sm text-gray-500">{t('shop.nothingFound')}</p>
            <button
              type="button"
              onClick={() => setRequestOpen(true)}
              className="mt-3 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white active:bg-indigo-700"
            >
              {t('shop.requestTitle')}
            </button>
          </div>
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
                    {/* точного остатка покупателю не показываем — только уровень */}
                    <div className={`text-xs ${
                      stockLevelOf(product) === 'IN_STOCK' ? 'text-green-700'
                        : stockLevelOf(product) === 'LOW' ? 'text-amber-700' : 'text-red-600'
                    }`}>
                      {stockLevelOf(product) === 'IN_STOCK' ? t('shop.inStock')
                        : stockLevelOf(product) === 'LOW' ? t('shop.lowStock') : t('shop.outOfStock')}
                    </div>
                  </div>
                  {product.inStock && (
                    inCart(product.productId) > 0 ? (
                      // счётчик прямо в карточке: добавил — сразу видно, сколько набрал
                      <div className="flex flex-shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => changeQuantity(product.productId, inCart(product.productId) - 1)}
                          aria-label="−"
                          className="h-11 w-11 rounded-xl border border-gray-300 text-lg leading-none text-gray-700 active:bg-gray-100"
                        >
                          −
                        </button>
                        <span className="w-7 text-center font-mono text-sm tabular-nums text-gray-900">
                          {inCart(product.productId)}
                        </span>
                        <button
                          type="button"
                          onClick={() => addToCart(product)}
                          disabled={inCart(product.productId) >= orderCapOf(product)}
                          aria-label="+"
                          className="h-11 w-11 rounded-xl border border-gray-300 text-lg leading-none text-gray-700 active:bg-gray-100 disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => addToCart(product)}
                        className="min-h-11 flex-shrink-0 rounded-xl bg-indigo-50 px-3 text-sm font-semibold text-indigo-700 active:bg-indigo-100"
                      >
                        {t('shop.add')}
                      </button>
                    )
                  )}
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

        {products.length > 0 && (
          <button
            type="button"
            onClick={() => setRequestOpen(true)}
            className="mt-3 w-full rounded-xl border border-dashed border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-600 active:bg-gray-50"
          >
            {t('shop.requestMissing')}
          </button>
        )}
      </div>

      {requestOpen && (
        <ProductRequestDialog
          storeId={storeId}
          initialName={query.trim()}
          isParts={isParts}
          onClose={() => setRequestOpen(false)}
        />
      )}

      {cartCount > 0 && !cartOpen && (
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="fixed inset-x-4 bottom-20 z-40 mx-auto flex max-w-md items-center justify-between rounded-xl bg-indigo-600 px-5 py-3.5 text-white shadow-lg active:bg-indigo-700"
        >
          <span className="text-sm font-semibold">{t('shop.order')}</span>
          <span className="font-mono text-sm tabular-nums">
            {cartCount} · {soum(cart.reduce((sum, line) => sum + line.product.salePrice * line.quantity, 0))}
          </span>
        </button>
      )}

      {cartOpen && (
        <DeliveryCart
          storeId={storeId}
          deliveryEnabled={shop?.deliveryEnabled ?? true}
          pickupEnabled={shop?.pickupEnabled ?? true}
          freeDeliveryFrom={shop?.freeDeliveryFrom ?? null}
          coords={coords}
          lines={cart}
          onChangeQuantity={changeQuantity}
          onClear={() => setCart([])}
          onClose={() => setCartOpen(false)}
        />
      )}
    </div>
  );
}
