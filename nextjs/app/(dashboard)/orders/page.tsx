'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { ApiError, api } from '@/lib/api';
import type { CustomerOrder, CustomerOrderStatus, PaymentMethod } from '@/lib/types';
import { formatDate, money, qty, shortId } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

const STATUSES: CustomerOrderStatus[] = ['NEW', 'ORDERED', 'ARRIVED', 'ISSUED', 'CANCELLED'];
/** NEW → ORDERED → ARRIVED; выдача идёт отдельной кнопкой, она создаёт продажу. */
const NEXT_STATUS: Partial<Record<CustomerOrderStatus, CustomerOrderStatus>> = {
  NEW: 'ORDERED',
  ORDERED: 'ARRIVED',
};

function statusVariant(status: CustomerOrderStatus) {
  if (status === 'ISSUED') return 'success' as const;
  if (status === 'CANCELLED') return 'danger' as const;
  if (status === 'ARRIVED') return 'warning' as const;
  return 'blue' as const;
}

export default function OrdersPage() {
  const { session } = useAuth();
  const { t } = useLang();
  const { show } = useNotice();

  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [status, setStatus] = useState<CustomerOrderStatus | 'ALL'>('ALL');
  const [loading, setLoading] = useState(false);
  const [card, setCard] = useState<CustomerOrder | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!session?.accountId || !session.storeId) return;
    setLoading(true);
    try {
      const result = await api.customerOrders.page(session.accountId, session.storeId, session.token, {
        status: status === 'ALL' ? undefined : status,
        page: 0,
        size: 50,
      });
      setOrders(result.items);
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [session, show, status]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function changeStatus(order: CustomerOrder, next: CustomerOrderStatus) {
    if (!session?.accountId || !session.storeId) return;
    setBusy(true);
    try {
      const updated = await api.customerOrders.updateStatus(
        session.accountId, session.storeId, session.token, order.id, next);
      show(t('orders.statusChanged'), 'success');
      setCard(updated);
      await load();
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function issue(order: CustomerOrder) {
    if (!session?.accountId || !session.storeId) return;
    setBusy(true);
    try {
      const updated = await api.customerOrders.issue(
        session.accountId, session.storeId, session.token, order.id, { paymentMethod });
      show(t('orders.issued'), 'success');
      setCard(updated);
      await load();
    } catch (err) {
      // 409 «сначала заведите товар в каталог» — самая частая причина отказа при выдаче
      const missingProduct = err instanceof ApiError && err.status === 409 && /catalog/i.test(err.message);
      show(missingProduct ? t('orders.needCatalogProduct') : (err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-gray-900">{t('orders.title')}</h1>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(['ALL', ...STATUSES] as const).map(value => (
          <button
            key={value}
            onClick={() => setStatus(value)}
            className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
              status === value
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-gray-200 bg-white text-gray-600 hover:border-indigo-300'
            }`}
          >
            {value === 'ALL' ? t('orders.allStatuses') : t(`orders.status.${value}` as const)}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-400">{t('common.loading')}</div>
        ) : orders.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-400">{t('orders.empty')}</div>
        ) : (
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr className="text-left text-xs uppercase tracking-widest text-gray-500">
                <th className="px-5 py-3 font-medium">{t('sales.date')}</th>
                <th className="px-5 py-3 font-medium">{t('orders.customer')}</th>
                <th className="px-5 py-3 font-medium">{t('orders.items')}</th>
                <th className="px-5 py-3 text-right font-medium">{t('orders.total')}</th>
                <th className="px-5 py-3 text-right font-medium">{t('orders.remaining')}</th>
                <th className="px-5 py-3 font-medium">{t('orders.expectedDate')}</th>
                <th className="px-5 py-3 font-medium">{t('common.status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orders.map(order => (
                <tr key={order.id} onClick={() => setCard(order)} className="cursor-pointer hover:bg-gray-50">
                  <td className="px-5 py-3 text-gray-600">{formatDate(order.createdAt)}</td>
                  <td className="px-5 py-3">
                    <div className="font-medium text-gray-900">{order.customerName}</div>
                    <div className="font-mono text-xs tabular-nums text-gray-400">{order.customerPhone}</div>
                  </td>
                  <td className="px-5 py-3 text-gray-600">
                    <div className="line-clamp-1">{order.items.map(item => item.name).join(', ')}</div>
                    <div className="font-mono text-xs tabular-nums text-gray-400">
                      {order.items.map(item => item.partNumberRaw).filter(Boolean).join(' · ')}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-gray-900">{money(order.totalAmount)}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-amber-700">{money(order.remainingAmount)}</td>
                  <td className="px-5 py-3 font-mono tabular-nums text-gray-500">{order.expectedDate ?? '—'}</td>
                  <td className="px-5 py-3">
                    <Badge variant={statusVariant(order.status)}>{t(`orders.status.${order.status}` as const)}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={card !== null} onClose={() => setCard(null)} title={t('orders.title')} size="lg">
        {card && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="font-semibold text-gray-900">{card.customerName}</div>
                <div className="font-mono text-xs tabular-nums text-gray-400">{card.customerPhone}</div>
              </div>
              <Badge variant={statusVariant(card.status)}>{t(`orders.status.${card.status}` as const)}</Badge>
            </div>

            <div className="divide-y divide-gray-100 rounded-xl border border-gray-200">
              {card.items.map(item => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-gray-900">{item.name}</div>
                    <div className="font-mono text-[11px] tabular-nums text-gray-400">
                      {[item.brand, item.partNumberRaw].filter(Boolean).join(' · ') || '—'}
                      {!item.productId && (
                        <span className="ml-1 rounded bg-amber-100 px-1.5 py-0.5 text-amber-700">{t('orders.noProduct')}</span>
                      )}
                    </div>
                  </div>
                  <div className="font-mono text-sm tabular-nums text-gray-700">
                    {money(item.price)} × {qty(item.quantity)}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 text-center sm:grid-cols-3">
              <div className="rounded-xl bg-gray-50 p-3">
                <div className="text-[11px] uppercase tracking-wider text-gray-400">{t('orders.total')}</div>
                <div className="font-mono text-lg font-semibold tabular-nums text-gray-900">{money(card.totalAmount)}</div>
              </div>
              <div className="rounded-xl bg-gray-50 p-3">
                <div className="text-[11px] uppercase tracking-wider text-gray-400">{t('orders.prepaid')}</div>
                <div className="font-mono text-lg font-semibold tabular-nums text-gray-900">{money(card.prepaidAmount)}</div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <div className="text-[11px] uppercase tracking-wider text-amber-600">{t('orders.remaining')}</div>
                <div className="font-mono text-lg font-semibold tabular-nums text-amber-900">{money(card.remainingAmount)}</div>
              </div>
            </div>

            {(card.expectedDate || card.note) && (
              <div className="rounded-xl border border-dashed border-gray-200 p-3 text-sm text-gray-600">
                {card.expectedDate && <div>{t('orders.expectedDate')}: <span className="font-mono tabular-nums">{card.expectedDate}</span></div>}
                {card.note && <div className="mt-1">{t('orders.note')}: {card.note}</div>}
              </div>
            )}

            {card.saleId && (
              <div className="text-sm text-gray-500">
                {t('orders.saleCreated')}: <span className="font-mono tabular-nums">{shortId(card.saleId)}</span>
              </div>
            )}

            {card.status === 'ARRIVED' && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-gray-50 p-3">
                {(['CASH', 'CARD', 'TRANSFER'] as PaymentMethod[]).map(method => (
                  <button
                    key={method}
                    onClick={() => setPaymentMethod(method)}
                    className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${
                      paymentMethod === method
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-gray-200 bg-white text-gray-500'
                    }`}
                  >
                    {method === 'CASH' ? t('pos.cash') : method === 'CARD' ? t('pos.card') : t('pos.transfer')}
                  </button>
                ))}
                <Button className="ml-auto" variant="success" disabled={busy} onClick={() => issue(card)}>
                  {t('orders.issue')}
                </Button>
              </div>
            )}

            <div className="flex flex-wrap gap-2 border-t border-dashed border-gray-200 pt-4">
              {NEXT_STATUS[card.status] && (
                <Button disabled={busy} onClick={() => changeStatus(card, NEXT_STATUS[card.status]!)}>
                  {t(`orders.status.${NEXT_STATUS[card.status]!}` as const)}
                </Button>
              )}
              {card.status !== 'ISSUED' && card.status !== 'CANCELLED' && (
                <Button variant="danger" disabled={busy} onClick={() => changeStatus(card, 'CANCELLED')}>
                  {t('orders.cancel')}
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
