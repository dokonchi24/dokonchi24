'use client';

import { useLang } from '@/components/providers/LangProvider';
import { money } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { CartPanel } from '@/components/pos/CartPanel';
import { paymentOptions, posCopy } from '@/components/pos/posCopy';
import type { PosCart } from '@/hooks/usePosCart';
import type { PosCheckout } from '@/hooks/usePosCheckout';

/** Правая панель кассы: чек, итог, оплата и действия. Перенесена из PosPage. */
export function ReceiptPanel({ cart: posCart, checkout }: { cart: PosCart; checkout: PosCheckout }) {
  const { t, lang } = useLang();
  const copy = posCopy[lang];
  const { cart, subtotal, total, discount, setDiscount, discountDraft, setDiscountDraft, clear } = posCart;
  const { paymentMethod, setPaymentMethod, completing, completeSale, openDebtSale, openReturnModal } = checkout;
  const PAYMENTS = paymentOptions(t);

  return (
    <div className="flex w-full flex-shrink-0 flex-col border-t border-gray-200 bg-gray-50 lg:h-full lg:min-h-0 lg:w-[380px] lg:overflow-hidden lg:border-t-0">

      {/* Шапка чека */}
      <div className="px-5 py-3 border-b border-dashed border-gray-300 flex items-center justify-between flex-shrink-0 bg-white">
        <span className="font-mono text-[11px] tracking-[0.2em] uppercase text-gray-400">{t('pos.cart')}</span>
        <span className="font-mono text-[11px] text-gray-400">{cart.length} {t('common.product').toLowerCase()}</span>
      </div>


      <CartPanel cart={posCart} />

      {/* Итог + оплата */}
      <div className="flex-shrink-0 bg-white border-t border-dashed border-gray-300 px-5 py-4 space-y-3">
        <div className="flex justify-between items-center text-sm text-gray-500">
          <span>{t('pos.total')}</span>
          <span className="font-mono">{money(subtotal)}</span>
        </div>
        <div className="flex justify-between items-center text-sm text-gray-500">
          <span>{t('pos.discount')}</span>
          <input
            type="text"
            inputMode="numeric"
            value={discountDraft ?? String(discount)}
            onFocus={e => {
              setDiscountDraft(String(discount));
              e.currentTarget.select();
            }}
            onChange={e => {
              setDiscountDraft(e.target.value);
              setDiscount(Math.max(0, Number(e.target.value) || 0));
            }}
            onBlur={() => setDiscountDraft(null)}
            className="w-28 text-right px-2.5 py-1.5 border border-gray-200 rounded-lg font-mono text-sm focus:outline-none focus:border-indigo-400"
          />
        </div>
        <div className="flex justify-between items-baseline border-t border-dashed border-gray-300 pt-3">
          <span className="font-mono text-xs tracking-[0.2em] uppercase text-gray-500">{t('pos.total')}</span>
          <span className="font-mono text-2xl font-semibold text-gray-900">{money(total)} <span className="text-sm text-gray-400">{t('common.currency')}</span></span>
        </div>

        {/* Способ оплаты — сегменты */}
        <div className="grid grid-cols-3 gap-1.5">
          {PAYMENTS.map(p => (
            <button
              key={p.value}
              onClick={() => setPaymentMethod(p.value)}
              className={`py-2 rounded-lg text-sm font-semibold transition-colors border
                ${paymentMethod === p.value
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'bg-white border-gray-200 text-gray-500 hover:border-indigo-300'
                }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <Button
          onClick={completeSale}
          disabled={completing || cart.length === 0}
          variant="success"
          size="lg"
          className="w-full font-mono"
        >
          {completing ? t('common.loading') : `${t('pos.checkout')} — ${money(total)}`}
        </Button>

        <Button
          onClick={openDebtSale}
          disabled={completing || cart.length === 0 || total <= 0}
          variant="secondary"
          size="lg"
          className="w-full border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
        >
          {copy.debtSale}
        </Button>

        <div className="grid grid-cols-2 gap-1.5">
          <Button onClick={clear} variant="secondary" size="sm">
            {t('pos.clear')}
          </Button>
          <Button onClick={openReturnModal} variant="danger" size="sm">
            {t('sales.return')}
          </Button>
        </div>
      </div>
    </div>
  );
}
