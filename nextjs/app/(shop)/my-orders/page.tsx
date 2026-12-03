'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useLang } from '@/components/providers/LangProvider';
import { api } from '@/lib/api';
import { clearBuyerSession, getBuyerSession } from '@/lib/auth';
import type { BuyerOrder, BuyerSession, DeliveryOrderStatus } from '@/lib/types';
import { formatDate, money, qty } from '@/lib/utils';
import { BuyerAuthDialog } from '@/components/shop/BuyerAuthDialog';

const STATUS_STYLES: Record<DeliveryOrderStatus, string> = {
  NEW: 'bg-amber-100 text-amber-700',
  ACCEPTED: 'bg-blue-100 text-blue-700',
  DELIVERING: 'bg-indigo-100 text-indigo-700',
  DELIVERED: 'bg-green-100 text-green-700',
  CANCELLED: 'bg-gray-200 text-gray-600',
};

/** История заказов покупателя: его заказы во всех магазинах сразу. */
export default function MyOrdersPage() {
  const { t } = useLang();
  const [buyer, setBuyer] = useState<BuyerSession | null>(null);
  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);

  const load = useCallback(async (session: BuyerSession) => {
    setLoading(true);
    try {
      setOrders(await api.buyer.orders(session.token));
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const session = getBuyerSession();
      setBuyer(session);
      if (session) {
        void load(session);
      } else {
        setLoading(false);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function signOut() {
    clearBuyerSession();
    setBuyer(null);
    setOrders([]);
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-10">
      <header className="flex items-center justify-between gap-3 py-5">
        <Link href="/shops" className="text-sm font-medium text-indigo-600">
          ← {t('shop.backToList')}
        </Link>
        {buyer && (
          <button
            type="button"
            onClick={signOut}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-gray-500 active:bg-gray-100"
          >
            {t('buyer.signOut')}
          </button>
        )}
      </header>

      <h1 className="text-xl font-semibold text-gray-900">{t('buyer.myOrders')}</h1>
      {buyer && (
        <p className="mt-0.5 text-sm text-gray-500">
          {[buyer.firstName, buyer.lastName].filter(Boolean).join(' ')} · {buyer.phone}
        </p>
      )}

      {!buyer ? (
        <div className="py-16 text-center">
          <p className="text-sm text-gray-500">{t('buyer.signInToSeeOrders')}</p>
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="mt-4 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white active:bg-indigo-700"
          >
            {t('buyer.signIn')}
          </button>
        </div>
      ) : loading ? (
        <div className="py-16 text-center text-sm text-gray-400">{t('common.loading')}</div>
      ) : orders.length === 0 ? (
        <div className="py-16 text-center text-sm text-gray-400">{t('buyer.noOrders')}</div>
      ) : (
        <div className="mt-5 space-y-3">
          {orders.map(order => (
            <div key={order.orderId} className="rounded-xl border border-gray-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/shops/${order.storeId}`}
                    className="text-base font-medium text-gray-900 underline-offset-2 hover:underline"
                  >
                    {order.storeName}
                  </Link>
                  <div className="mt-0.5 text-xs text-gray-400">
                    {formatDate(order.createdAt)} ·{' '}
                    {order.fulfillment === 'PICKUP' ? t('shop.pickup') : t('shop.delivery')}
                  </div>
                </div>
                <span
                  className={`flex-shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[order.status]}`}
                >
                  {t(`delivery.status.${order.status}` as const)}
                </span>
              </div>

              {order.address && (
                <div className="mt-2 text-sm text-gray-500">{order.address}</div>
              )}

              <div className="mt-3 divide-y divide-gray-100 border-t border-gray-100">
                {order.items.map((item, index) => (
                  <div key={`${order.orderId}-${index}`} className="flex items-center justify-between py-2">
                    <span className="min-w-0 truncate text-sm text-gray-700">{item.name}</span>
                    <span className="ml-3 flex-shrink-0 font-mono text-xs tabular-nums text-gray-500">
                      {qty(item.quantity)} × {money(item.price)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-2 space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">{t('shop.itemsAmount')}</span>
                  <span className="font-mono tabular-nums text-gray-700">{money(order.itemsAmount)}</span>
                </div>
                {order.deliveryFee > 0 && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">{t('shop.deliveryFee')}</span>
                    <span className="font-mono tabular-nums text-gray-700">{money(order.deliveryFee)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-gray-100 pt-1">
                  <span className="text-sm font-medium text-gray-700">{t('shop.total')}</span>
                  <span className="font-mono text-base font-semibold tabular-nums text-gray-900">
                    {money(order.totalAmount)}
                  </span>
                </div>
              </div>

              {order.cancelReason && (
                <p className="mt-2 text-xs text-red-600">{order.cancelReason}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {authOpen && (
        <BuyerAuthDialog
          onDone={session => {
            setBuyer(session);
            setAuthOpen(false);
            void load(session);
          }}
          onClose={() => setAuthOpen(false)}
        />
      )}
    </div>
  );
}
