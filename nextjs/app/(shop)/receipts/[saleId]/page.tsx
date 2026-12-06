'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLang } from '@/components/providers/LangProvider';
import { api } from '@/lib/api';
import { getBuyerSession } from '@/lib/auth';
import type { BuyerReceiptDetail, PaymentMethod } from '@/lib/types';
import { formatDate, money, qty, soum } from '@/lib/utils';
import { RowSkeleton } from '@/components/shop/Skeleton';
import type { TranslationKey } from '@/lib/i18n';

const PAYMENT_KEYS: Record<PaymentMethod, TranslationKey> = {
  CASH: 'pos.cash',
  CARD: 'pos.card',
  TRANSFER: 'pos.transfer',
  CREDIT: 'pos.credit',
};

/** Один чек: что купили, по какой цене и как платили. */
export default function ReceiptPage() {
  const params = useParams<{ saleId: string }>();
  const { t } = useLang();
  const [receipt, setReceipt] = useState<BuyerReceiptDetail | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => {
      const buyer = getBuyerSession();
      if (!buyer) {
        setMissing(true);
        return;
      }
      void api.buyer.receipt(buyer.token, params.saleId)
        .then(found => { if (alive) setReceipt(found); })
        .catch(() => { if (alive) setMissing(true); });
    }, 0);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [params.saleId]);

  if (missing) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-sm text-gray-500">{t('receipts.notFound')}</p>
        <Link href="/receipts" className="mt-4 inline-block text-sm font-medium text-indigo-600">
          {t('receipts.title')}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-10">
      <header className="py-4">
        <Link href="/receipts" className="text-[13px] font-medium leading-[18px] text-indigo-600">
          ← {t('receipts.title')}
        </Link>
      </header>

      {!receipt ? (
        <RowSkeleton />
      ) : (
        <>
          <div className="rounded-[14px] border border-gray-200 bg-white p-4">
            <div className="text-[17px] font-semibold leading-6 text-gray-900">{receipt.storeName}</div>
            <div className="mt-1 text-[13px] leading-[18px] tabular-nums text-gray-500">
              {formatDate(receipt.createdAt)}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {receipt.paymentMethod && (
                <span className="rounded-full bg-gray-100 px-3 py-1 text-[12px] font-medium leading-4 text-gray-600">
                  {t(PAYMENT_KEYS[receipt.paymentMethod])}
                </span>
              )}
              {/* у долговой продажи способ оплаты и так «в долг» — метку не дублируем */}
              {receipt.onCredit && receipt.paymentMethod !== 'CREDIT' && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-[12px] font-medium leading-4 text-amber-800">
                  {t('receipts.onCredit')}
                </span>
              )}
              {receipt.status === 'RETURNED' && (
                <span className="rounded-full bg-red-50 px-3 py-1 text-[12px] font-medium leading-4 text-red-700">
                  {t('receipts.returned')}
                </span>
              )}
              {receipt.status === 'PARTIALLY_RETURNED' && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-[12px] font-medium leading-4 text-amber-800">
                  {t('receipts.partiallyReturned')}
                </span>
              )}
            </div>
          </div>

          <div className="mt-4 divide-y divide-gray-100 overflow-hidden rounded-[14px] border border-gray-200 bg-white">
            {receipt.items.map((item, index) => (
              <div key={`${item.name}-${index}`} className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="text-[15px] leading-5 text-gray-900">{item.name}</div>
                  <div className="mt-1 font-mono text-[13px] leading-[18px] tabular-nums text-gray-500">
                    {qty(item.quantity)} × {money(item.price)}
                    {item.returnedQuantity > 0 && (
                      <span className="ml-2 text-red-600">
                        {t('receipts.returned')} {qty(item.returnedQuantity)}
                      </span>
                    )}
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[15px] font-medium leading-5 tabular-nums text-gray-900">
                  {money(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 space-y-2 rounded-[14px] border border-gray-200 bg-white p-4">
            {receipt.discountTotal > 0 && (
              <div className="flex items-center justify-between text-[13px] leading-[18px] text-gray-500">
                <span>{t('receipts.discount')}</span>
                <span className="font-mono tabular-nums">−{money(receipt.discountTotal)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-dashed border-gray-200 pt-2">
              <span className="text-[13px] leading-[18px] text-gray-500">{t('pos.total')}</span>
              <span className="text-[28px] font-semibold leading-8 tabular-nums text-gray-900">
                {soum(receipt.total)}
              </span>
            </div>
            {receipt.onCredit && (
              <div className="flex items-center justify-between text-[13px] leading-[18px] text-gray-500">
                <span>{t('receipts.paid')}</span>
                <span className="font-mono tabular-nums">{money(receipt.paidAmount)}</span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
