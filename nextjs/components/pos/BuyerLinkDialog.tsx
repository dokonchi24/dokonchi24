'use client';

import { useEffect, useRef, useState } from 'react';
import { useLang } from '@/components/providers/LangProvider';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { looksLikeBuyerCode } from '@/lib/buyer-code';
import type { PosCheckout } from '@/hooks/usePosCheckout';

/**
 * Сканирование кода покупателя. Поле одно и сразу в фокусе: сканер на прилавке
 * печатает цифры и жмёт Enter сам, кассиру остаётся только навести его на экран
 * телефона. Руками телефон здесь не набирают — иначе механикой не пользуются.
 */
export function BuyerLinkDialog({ checkout }: { checkout: PosCheckout }) {
  const { t } = useLang();
  const { buyerDialog, setBuyerDialog, linkingBuyer, linkBuyerByCode } = checkout;
  const [code, setCode] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  // сканер присылает и цифры, и Enter — чтобы не отправить код дважды
  const sentRef = useRef('');

  // Поле чистим и ставим в фокус при открытии: сканер начинает печатать сразу,
  // как только кассир навёл его на экран телефона.
  useEffect(() => {
    if (!buyerDialog) return;
    const timer = window.setTimeout(() => {
      setCode('');
      sentRef.current = '';
      inputRef.current?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [buyerDialog]);

  async function submit(value: string) {
    const scanned = value.trim();
    if (!scanned || linkingBuyer || sentRef.current === scanned) return;
    sentRef.current = scanned;
    const linked = await linkBuyerByCode(scanned);
    if (!linked) {
      // код не найден — поле чистое и снова в фокусе, можно сканировать ещё раз
      sentRef.current = '';
      setCode('');
      inputRef.current?.focus();
    }
  }

  return (
    <Modal open={buyerDialog} onClose={() => setBuyerDialog(false)} title={t('pos.buyer')} size="sm">
      <div className="space-y-3 p-5">
        <p className="text-sm text-gray-500">{t('pos.buyerScan')}</p>
        <input
          ref={inputRef}
          value={code}
          inputMode="numeric"
          autoComplete="off"
          onChange={event => {
            setCode(event.target.value);
            // сканер без Enter: отправляем, как только код стал полным
            if (looksLikeBuyerCode(event.target.value)) void submit(event.target.value);
          }}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void submit(code);
            }
          }}
          placeholder="99 •••• •••• ••"
          className="w-full rounded-xl border border-gray-300 px-4 py-3 font-mono text-lg tabular-nums focus:border-indigo-400 focus:outline-none"
        />
        <p className="text-xs text-gray-400">{t('pos.buyerScanHint')}</p>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => setBuyerDialog(false)} variant="secondary" size="lg">
            {t('common.cancel')}
          </Button>
          <Button
            onClick={() => void submit(code)}
            disabled={linkingBuyer || code.trim().length === 0}
            variant="primary"
            size="lg"
          >
            {linkingBuyer ? t('common.loading') : t('pos.buyer')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
