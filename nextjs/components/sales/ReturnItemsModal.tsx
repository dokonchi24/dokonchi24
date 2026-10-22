'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { ApiError, api } from '@/lib/api';
import type { ReturnReason, Sale } from '@/lib/types';
import { money, qty } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

const REASONS: ReturnReason[] = ['NOT_FITTING', 'DEFECT', 'CHANGED_MIND', 'OTHER'];

/** Сколько ещё можно вернуть по позиции. */
function remainingOf(item: Sale['items'][number]): number {
  return Math.max(0, Number(item.quantity) - Number(item.returnedQuantity ?? 0));
}

interface ReturnItemsModalProps {
  sale: Sale;
  onClose: () => void;
  onReturned: () => void;
}

/** Частичный возврат с причиной. Обмен — тот же возврат плюс сумма к зачёту на кассе. */
export function ReturnItemsModal({ sale, onClose, onReturned }: ReturnItemsModalProps) {
  const { session } = useAuth();
  const { t } = useLang();
  const { show } = useNotice();
  const router = useRouter();

  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [reason, setReason] = useState<ReturnReason | ''>('');
  const [submitting, setSubmitting] = useState(false);
  const [exchangeCredit, setExchangeCredit] = useState<number | null>(null);

  const selected = sale.items
    .map(item => ({ item, quantity: Number((amounts[item.id] ?? '').replace(',', '.')) || 0 }))
    .filter(row => row.quantity > 0);
  const selectedTotal = selected.reduce((sum, row) => sum + row.item.salePrice * row.quantity, 0);

  function fillWholeCheck() {
    const next: Record<string, string> = {};
    for (const item of sale.items) {
      const rest = remainingOf(item);
      if (rest > 0) next[item.id] = String(rest);
    }
    setAmounts(next);
  }

  async function submit(exchange: boolean) {
    if (!session?.accountId || !session.storeId) return;
    if (selected.length === 0) { show(t('returns.nothingSelected'), 'warning'); return; }
    if (!reason) { show(t('returns.reasonRequired'), 'warning'); return; }
    for (const row of selected) {
      if (row.quantity > remainingOf(row.item)) { show(t('returns.tooMuch'), 'warning'); return; }
    }
    setSubmitting(true);
    try {
      // Чек PARTIALLY_RETURNED бэкенд не принимает без тела, поэтому позиции шлём всегда
      const result = await api.sales.returnSale(session.accountId, session.storeId, sale.id, session.token, {
        items: selected.map(row => ({ saleItemId: row.item.id, quantity: row.quantity })),
        reason,
      });
      show(t('sales.returnDone'), 'success');
      onReturned();
      if (exchange) {
        setExchangeCredit(Math.abs(Number(result.total)));
      } else {
        onClose();
      }
    } catch (err) {
      const debtBlocked = err instanceof ApiError && err.status === 409 && /debt/i.test(err.message);
      show(debtBlocked ? t('returns.debtConflict') : (err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={t('returns.title')} size="lg">
      {exchangeCredit !== null ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-center">
            <div className="text-xs uppercase tracking-wider text-amber-600">{t('returns.exchangeCredit')}</div>
            <div className="mt-1 font-mono text-3xl font-semibold tabular-nums text-amber-900">{money(exchangeCredit)}</div>
            <p className="mt-2 text-sm text-amber-700">{t('returns.exchangeHint')}</p>
          </div>
          <Button size="lg" className="w-full" onClick={() => { onClose(); router.push('/pos'); }}>
            {t('returns.openPos')}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-gray-500">{t('returns.selectItems')}</p>
            <Button size="sm" variant="secondary" onClick={fillWholeCheck}>{t('returns.wholeCheck')}</Button>
          </div>

          <div className="divide-y divide-gray-100 rounded-xl border border-gray-200">
            {sale.items.map(item => {
              const rest = remainingOf(item);
              const returned = Number(item.returnedQuantity ?? 0);
              return (
                <div key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-gray-900">{item.name}</div>
                    <div className="font-mono text-[11px] tabular-nums text-gray-400">
                      {money(item.salePrice)} × {qty(item.quantity)}
                      {returned > 0 && <> · {t('returns.alreadyReturned')}: {qty(returned)}</>}
                      {' · '}{t('returns.available')}: {qty(rest)}
                    </div>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max={rest}
                    step="0.001"
                    disabled={rest <= 0}
                    value={amounts[item.id] ?? ''}
                    onChange={event => setAmounts(current => ({ ...current, [item.id]: event.target.value }))}
                    placeholder="0"
                    className="w-24 rounded-lg border border-gray-200 px-3 py-1.5 text-right font-mono tabular-nums text-sm focus:border-indigo-400 focus:outline-none disabled:bg-gray-50 disabled:text-gray-300"
                  />
                </div>
              );
            })}
          </div>

          <div>
            <div className="mb-1.5 text-sm font-medium text-gray-700">{t('returns.reason')}</div>
            <div className="flex flex-wrap gap-1.5">
              {REASONS.map(value => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setReason(value)}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                    reason === value
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-gray-200 bg-white text-gray-600 hover:border-indigo-300'
                  }`}
                >
                  {t(`returns.${value}` as const)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-gray-200 pt-4">
            <span className="font-mono text-lg font-semibold tabular-nums text-gray-900">{money(selectedTotal)}</span>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => submit(true)} disabled={submitting}>
                {t('returns.exchange')}
              </Button>
              <Button variant="danger" onClick={() => submit(false)} disabled={submitting}>
                {submitting ? t('common.loading') : t('returns.submit')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
