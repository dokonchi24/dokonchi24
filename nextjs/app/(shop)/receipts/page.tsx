'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLang } from '@/components/providers/LangProvider';
import { api } from '@/lib/api';
import { getBuyerSession } from '@/lib/auth';
import type { BuyerReceipt, BuyerSession } from '@/lib/types';
import { formatDate, formatDateOnly, money, soum } from '@/lib/utils';
import { BuyerAuthDialog } from '@/components/shop/BuyerAuthDialog';
import { RowSkeleton } from '@/components/shop/Skeleton';

/** Месяц покупки по времени Ташкента: «12.03.2026» → «03.2026». */
function monthOf(date: string | Date): string {
  return formatDateOnly(date).slice(3);
}

/**
 * «Мои чеки» — покупки, пришедшие с кассы. Главная причина открыть приложение
 * второй раз: бумажный чек теряется, этот остаётся.
 */
export default function ReceiptsPage() {
  const { t } = useLang();
  const [buyer, setBuyer] = useState<BuyerSession | null>(null);
  const [receipts, setReceipts] = useState<BuyerReceipt[] | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [thisMonth, setThisMonth] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setBuyer(getBuyerSession());
      setThisMonth(monthOf(new Date()));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!buyer) return;
    let alive = true;
    const timer = window.setTimeout(() => {
      void api.buyer.receipts(buyer.token)
        .then(list => { if (alive) setReceipts(list); })
        .catch(() => { if (alive) setReceipts([]); });
    }, 0);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [buyer]);

  const month = (receipts ?? []).filter(receipt => monthOf(receipt.createdAt) === thisMonth);
  const monthTotal = month.reduce((sum, receipt) => sum + receipt.total, 0);

  return (
    <div className="mx-auto max-w-2xl px-4 pb-10">
      <h1 className="py-4 text-xl font-semibold text-gray-900">{t('receipts.title')}</h1>

      {!buyer ? (
        <div className="rounded-[14px] border border-dashed border-gray-300 bg-white px-5 py-8 text-center">
          <p className="text-sm text-gray-500">{t('receipts.signInHint')}</p>
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="mt-4 min-h-11 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white active:bg-indigo-700"
          >
            {t('buyer.signIn')}
          </button>
        </div>
      ) : receipts === null ? (
        <RowSkeleton />
      ) : receipts.length === 0 ? (
        <div className="rounded-[14px] border border-dashed border-gray-300 bg-white px-5 py-8 text-center">
          <p className="text-sm text-gray-600">{t('receipts.empty')}</p>
          <p className="mt-1 text-[13px] leading-[18px] text-gray-500">{t('receipts.emptyHint')}</p>
        </div>
      ) : (
        <>
          {/* итог месяца считаем на месте: сервер отдаёт чеки, а не отчёты */}
          <div className="rounded-[14px] border border-gray-200 bg-white p-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="text-[12px] uppercase leading-4 tracking-wide text-gray-400">
                  {t('receipts.thisMonth')}
                </div>
                <div className="mt-1 text-[28px] font-semibold leading-8 tabular-nums text-gray-900">
                  {soum(monthTotal)}
                </div>
              </div>
              <div className="text-right text-[13px] leading-[18px] text-gray-500">
                {t('receipts.count')}: <span className="tabular-nums">{month.length}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 divide-y divide-gray-100 overflow-hidden rounded-[14px] border border-gray-200 bg-white">
            {receipts.map(receipt => (
              <Link
                key={receipt.saleId}
                href={`/receipts/${receipt.saleId}`}
                className="flex min-h-12 items-center justify-between gap-3 p-4"
              >
                <div className="min-w-0">
                  <div className="text-[15px] font-medium leading-5 text-gray-900 tabular-nums">
                    {formatDate(receipt.createdAt)}
                  </div>
                  <div className="mt-1 truncate text-[13px] leading-[18px] text-gray-500">
                    {[
                      `${receipt.itemCount} ${t('receipts.positionsShort')}`,
                      receipt.storeName,
                      receipt.onCredit ? t('receipts.onCredit') : null,
                      receipt.status === 'RETURNED' ? t('receipts.returned')
                        : receipt.status === 'PARTIALLY_RETURNED' ? t('receipts.partiallyReturned')
                        : null,
                    ].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[15px] font-semibold leading-5 tabular-nums text-gray-900">
                  {money(receipt.total)}
                </span>
              </Link>
            ))}
          </div>

          <p className="mt-4 text-[13px] leading-[18px] text-gray-500">{t('receipts.hint')}</p>
        </>
      )}

      {authOpen && (
        <BuyerAuthDialog
          onDone={session => { setBuyer(session); setAuthOpen(false); }}
          onClose={() => setAuthOpen(false)}
        />
      )}
    </div>
  );
}
