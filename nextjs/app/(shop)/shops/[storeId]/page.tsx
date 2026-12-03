'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLang } from '@/components/providers/LangProvider';
import { api } from '@/lib/api';
import type { PublicProduct, PublicStoreHit } from '@/lib/types';
import { money, soum } from '@/lib/utils';
import { formatDistance, useBuyerLocation } from '@/lib/geo';
import { OpenBadge, StoreTypeBadge } from '@/components/shop/ShopBadges';
import { DeliveryCart, type CartLine } from '@/components/shop/DeliveryCart';
import { MapView } from '@/components/shop/MapView';
import { ProductRequestDialog } from '@/components/shop/ProductRequestDialog';
import { RowSkeleton } from '@/components/shop/Skeleton';
import { clearStoredCart, getStoredCart, pinStore, storeCart } from '@/lib/shop-prefs';
import { orderCapOf, stockLevelOf } from '@/lib/catalog';

const PAGE_SIZE = 30;

/** Телефон в ссылку чата: wa.me принимает только цифры. */
function chatLink(phone: string): string {
  return `https://wa.me/${phone.replace(/\D/g, '')}`;
}

export default function ShopPage() {
  const params = useParams<{ storeId: string }>();
  const storeId = params.storeId;
  const { t } = useLang();

  const { coords } = useBuyerLocation();
  const [shop, setShop] = useState<PublicStoreHit | null>(null);
  const [products, setProducts] = useState<PublicProduct[]>([]);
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
            {store.phone && (
              <a
                href={chatLink(store.phone)}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-gray-300 bg-white px-4 py-3 text-center text-sm font-semibold text-gray-700 active:bg-gray-50"
              >
                {t('shop.chat')}
              </a>
            )}
            <button
              type="button"
              onClick={() => void share()}
              className="rounded-xl border border-gray-300 bg-white px-4 py-3 text-center text-sm font-semibold text-gray-700 active:bg-gray-50"
            >
              {shared ? t('shop.linkCopied') : t('shop.share')}
            </button>
            {store.latitude != null && store.longitude != null && (
              <button
                type="button"
                onClick={() => setMapOpen(value => !value)}
                className="rounded-xl border border-gray-300 bg-white px-4 py-3 text-center text-sm font-semibold text-gray-700 active:bg-gray-50"
              >
                {mapOpen ? t('shop.hideMap') : t('shop.onMap')}
              </button>
            )}
          </div>

          {/* условия получения заказа — видны до того, как он соберёт корзину */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {shop?.deliveryEnabled && (
              <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                {shop.deliveryFee > 0
                  ? `${t('shop.delivery')} ${money(shop.deliveryFee)}`
                  : t('shop.deliveryFree')}
              </span>
            )}
            {shop?.freeDeliveryFrom != null && (
              <span className="text-xs text-gray-500">
                {t('shop.freeFrom')} {money(shop.freeDeliveryFrom)}
              </span>
            )}
            {shop?.pickupEnabled && (
              <span className="rounded-lg bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                {t('shop.pickup')}
              </span>
            )}
            {formatDistance(shop?.distanceKm ?? null) && (
              <span className="font-mono text-xs tabular-nums text-gray-400">
                {formatDistance(shop?.distanceKm ?? null)}
              </span>
            )}
          </div>

          {store.openNow === false && (
            <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {t('shop.closedNowWarning')}
              {store.opensAt ? ` ${t('shop.opensAt')} ${store.opensAt.slice(0, 5)}` : ''}
            </p>
          )}

          {mapOpen && store.latitude != null && store.longitude != null && (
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
        </section>
      )}

      <h2 className="mt-6 mb-3 text-base font-medium text-gray-700">{t('shop.products')}</h2>

      <input
        value={query}
        onChange={event => setQuery(event.target.value)}
        placeholder={isParts ? t('shop.searchProducts') : t('shop.searchAnyProduct')}
        className="mb-3 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-base focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
      />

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
          className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-md items-center justify-between rounded-xl bg-indigo-600 px-5 py-3.5 text-white shadow-lg active:bg-indigo-700"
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
