'use client';

import { useEffect, useState } from 'react';
import { useLang } from '@/components/providers/LangProvider';
import { api, ApiError } from '@/lib/api';
import { getBuyerSession } from '@/lib/auth';

interface Props {
  storeId: string;
  /** Чем человек искал, когда ничего не нашлось — подставляем в заявку. */
  initialName?: string;
  isParts: boolean;
  onClose: () => void;
}

/**
 * «Нет в наличии — оставить заявку». Для автозапчастей это половина оборота:
 * деталь заказывают под клиента, и магазин уже ведёт такие заказы в кассе.
 */
export function ProductRequestDialog({ storeId, initialName = '', isParts, onClose }: Props) {
  const { t } = useLang();
  const [name, setName] = useState(initialName);
  const [brand, setBrand] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const session = getBuyerSession();
      if (session) {
        setBuyerName([session.firstName, session.lastName].filter(Boolean).join(' '));
        setPhone(session.phone);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function submit() {
    if (!name.trim() || !buyerName.trim() || !phone.trim()) {
      setError(t('shop.fillRequestFields'));
      return;
    }
    setSending(true);
    setError(null);
    try {
      await api.publicShops.requestProduct(storeId, {
        buyerName: buyerName.trim(),
        buyerPhone: phone.trim(),
        note: note.trim() || null,
        items: [{
          name: name.trim(),
          brand: brand.trim() || null,
          partNumber: partNumber.trim() || null,
          quantity: 1,
        }],
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('shop.requestFailed'));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl">
        {done ? (
          <>
            <h2 className="text-lg font-semibold text-gray-900">{t('shop.requestSent')}</h2>
            <p className="mt-1 text-sm text-gray-500">{t('shop.requestSentHint')}</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-5 w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white active:bg-indigo-700"
            >
              {t('shop.close')}
            </button>
          </>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">{t('shop.requestTitle')}</h2>
                <p className="mt-0.5 text-sm text-gray-500">{t('shop.requestHint')}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-gray-500 active:bg-gray-100"
              >
                {t('shop.close')}
              </button>
            </div>

            <div className="mt-4 space-y-2">
              <input
                value={name}
                onChange={event => setName(event.target.value)}
                placeholder={t('shop.requestProductName')}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:border-indigo-500 focus:outline-none"
              />
              {isParts && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={brand}
                    onChange={event => setBrand(event.target.value)}
                    placeholder={t('products.brand')}
                    className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    value={partNumber}
                    onChange={event => setPartNumber(event.target.value)}
                    placeholder={t('products.partNumber')}
                    className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}
              <input
                value={buyerName}
                onChange={event => setBuyerName(event.target.value)}
                placeholder={t('shop.buyerName')}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:border-indigo-500 focus:outline-none"
              />
              <input
                value={phone}
                onChange={event => setPhone(event.target.value)}
                inputMode="tel"
                placeholder={t('shop.buyerPhone')}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:border-indigo-500 focus:outline-none"
              />
              <input
                value={note}
                onChange={event => setNote(event.target.value)}
                placeholder={t('shop.orderNote')}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

            <button
              type="button"
              onClick={() => void submit()}
              disabled={sending}
              className="mt-4 w-full rounded-xl bg-indigo-600 px-4 py-3.5 text-base font-semibold text-white active:bg-indigo-700 disabled:opacity-50"
            >
              {sending ? t('common.loading') : t('shop.requestSend')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
