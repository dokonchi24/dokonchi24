'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { DeliveryOrder, DeliveryOrderStatus } from '@/lib/types';
import { formatDate, money, qty, shortId } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

/** Следующий шаг заказа одной кнопкой: курьеру не нужен выпадающий список статусов. */
const NEXT_STATUS: Partial<Record<DeliveryOrderStatus, DeliveryOrderStatus>> = {
  NEW: 'ACCEPTED',
  ACCEPTED: 'DELIVERING',
  DELIVERING: 'DELIVERED',
};

const NEXT_LABEL: Partial<Record<DeliveryOrderStatus, 'delivery.accept' | 'delivery.start' | 'delivery.complete'>> = {
  NEW: 'delivery.accept',
  ACCEPTED: 'delivery.start',
  DELIVERING: 'delivery.complete',
};

function statusVariant(status: DeliveryOrderStatus) {
  if (status === 'DELIVERED') return 'success' as const;
  if (status === 'CANCELLED') return 'danger' as const;
  if (status === 'DELIVERING') return 'warning' as const;
  return 'blue' as const;
}

export default function DeliveryPage() {
  const { session } = useAuth();
  const { t } = useLang();
  const { show } = useNotice();

  const [orders, setOrders] = useState<DeliveryOrder[]>([]);
  const [filter, setFilter] = useState<'ACTIVE' | 'ALL'>('ACTIVE');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.accountId || !session.storeId) return;
    setLoading(true);
    try {
      const result = await api.delivery.list(
        session.accountId, session.storeId, session.token, filter, 0, 50);
      setOrders(result.items);
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [session, show, filter]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  // новые заказы приходят с телефона покупателя, поэтому список сам обновляется
  useEffect(() => {
    const timer = window.setInterval(() => { void load(); }, 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function changeStatus(order: DeliveryOrder, next: DeliveryOrderStatus) {
    if (!session?.accountId || !session.storeId) return;
    setBusyId(order.orderId);
    try {
      await api.delivery.updateStatus(
        session.accountId, session.storeId, session.token, order.orderId, next);
      await load();
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-gray-900">{t('delivery.title')}</h1>
        <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1">
          {(['ACTIVE', 'ALL'] as const).map(value => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                filter === value ? 'bg-indigo-600 text-white' : 'text-gray-600'
              }`}
            >
              {value === 'ACTIVE' ? t('delivery.active') : t('delivery.all')}
            </button>
          ))}
        </div>
      </div>

      {loading && orders.length === 0 ? (
        <p className="py-12 text-center text-sm text-gray-400">{t('common.loading')}</p>
      ) : orders.length === 0 ? (
        <p className="py-12 text-center text-sm text-gray-400">{t('delivery.empty')}</p>
      ) : (
        <div className="space-y-3">
          {orders.map(order => {
            const next = NEXT_STATUS[order.status];
            const nextLabel = NEXT_LABEL[order.status];
            return (
              <div key={order.orderId} className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs tabular-nums text-gray-400">
                        {shortId(order.orderId)}
                      </span>
                      <Badge variant={statusVariant(order.status)}>
                        {t(`delivery.status.${order.status}`)}
                      </Badge>
                      {/* кассиру важно сразу видеть: везти или заказ заберут сами */}
                      <Badge variant={order.fulfillment === 'PICKUP' ? 'default' : 'blue'}>
                        {order.fulfillment === 'PICKUP' ? t('shop.pickup') : t('shop.delivery')}
                      </Badge>
                    </div>
                    <div className="mt-1 text-sm font-medium text-gray-900">{order.buyerName}</div>
                    {order.address && <div className="text-sm text-gray-500">{order.address}</div>}
                    {order.note && <div className="mt-0.5 text-xs text-gray-400">{order.note}</div>}
                    <div className="mt-0.5 text-xs text-gray-400">{formatDate(order.createdAt)}</div>
                  </div>
                  <div className="flex-shrink-0 text-right">
                    <div className="font-mono text-base font-semibold tabular-nums text-gray-900">
                      {money(order.totalAmount)}
                    </div>
                    {order.deliveryFee > 0 && (
                      <div className="font-mono text-xs tabular-nums text-gray-400">
                        {money(order.itemsAmount)} + {money(order.deliveryFee)}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-3 divide-y divide-gray-50 rounded-lg bg-gray-50 px-3">
                  {order.items.map(item => (
                    <div key={`${order.orderId}-${item.productId ?? item.name}`} className="flex justify-between py-2 text-sm">
                      <span className="min-w-0 truncate text-gray-700">{item.name}</span>
                      <span className="ml-3 flex-shrink-0 font-mono tabular-nums text-gray-500">
                        {qty(item.quantity)} × {money(item.price)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={`tel:${order.buyerPhone}`}
                    className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 active:bg-gray-50"
                  >
                    {t('delivery.call')} {order.buyerPhone}
                  </a>
                  {order.latitude != null && order.longitude != null && (
                    <a
                      href={`https://maps.google.com/?q=${order.latitude},${order.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 active:bg-gray-50"
                    >
                      {t('delivery.onMap')}
                    </a>
                  )}
                  {next && nextLabel && (
                    <Button
                      onClick={() => void changeStatus(order, next)}
                      disabled={busyId === order.orderId}
                    >
                      {t(nextLabel)}
                    </Button>
                  )}
                  {order.status !== 'DELIVERED' && order.status !== 'CANCELLED' && (
                    <Button
                      variant="ghost"
                      onClick={() => void changeStatus(order, 'CANCELLED')}
                      disabled={busyId === order.orderId}
                    >
                      {t('delivery.cancel')}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
