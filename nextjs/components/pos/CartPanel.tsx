'use client';

import { useLang } from '@/components/providers/LangProvider';
import { money, qty } from '@/lib/utils';
import type { PosCart } from '@/hooks/usePosCart';

/** Строки чека. Перенесены из PosPage без изменений разметки. */
export function CartPanel({ cart: posCart }: { cart: PosCart }) {
  const { t } = useLang();
  const { cart, qtyDraft, setQtyDraft, updateQty, stepQty, finalizeQty, removeItem } = posCart;

  return (
    <div className="min-h-[120px] flex-1 overflow-y-auto bg-white px-5 lg:min-h-0">
      {cart.length === 0 ? (
        <div className="flex items-center justify-center h-full py-12">
          <div className="text-gray-300 text-sm text-center leading-relaxed">
            {t('pos.empty')}<br />
            <span className="text-xs">{t('pos.itemHint')}</span>
          </div>
        </div>
      ) : (
        cart.map(item => (
          <div key={item.productId} className="py-2.5 border-b border-dotted border-gray-200">
            <div className="flex items-start justify-between gap-2 mb-1.5">
              <div className="min-w-0">
                <div className="text-sm font-medium text-gray-900 truncate">{item.name}</div>
                <div className="font-mono text-[11px] text-gray-400 tabular-nums">{money(item.salePrice)} × {qty(item.quantity)}</div>
                {item.priceTier === 'WHOLESALE' && (
                  <div className="mt-0.5 flex flex-wrap items-center gap-1">
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-700">
                      {t('parts.tierWholesale')}
                    </span>
                    {item.wholesalePrice == null && (
                      <span className="text-[10px] text-gray-400">{t('parts.retailFallback')}</span>
                    )}
                  </div>
                )}
              </div>
              <div className="font-mono text-sm font-semibold text-gray-900 whitespace-nowrap">{money(item.salePrice * item.quantity)}</div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => stepQty(item.productId, -1)}
                className="w-7 h-7 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-100 leading-none font-mono"
              >−</button>
              <input
                type="text"
                inputMode="decimal"
                value={qtyDraft?.id === item.productId ? qtyDraft.text : String(item.quantity)}
                onFocus={e => {
                  setQtyDraft({ id: item.productId, text: String(item.quantity) });
                  e.currentTarget.select();
                }}
                onChange={e => {
                  const text = e.target.value;
                  setQtyDraft({ id: item.productId, text });
                  updateQty(item.productId, parseFloat(text.replace(',', '.')) || 0);
                }}
                onBlur={() => {
                  setQtyDraft(null);
                  finalizeQty(item.productId);
                }}
                className="w-20 text-center px-1 py-1 border border-gray-200 rounded-lg font-mono text-sm focus:outline-none focus:border-indigo-400"
              />
              <button
                onClick={() => stepQty(item.productId, 1)}
                className="w-7 h-7 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-100 leading-none font-mono"
              >+</button>
              <button
                onClick={() => removeItem(item.productId)}
                className="ml-auto w-7 h-7 rounded-lg text-red-300 hover:text-red-500 hover:bg-red-50 text-base leading-none"
                aria-label={t('common.delete')}
              >×</button>
            </div>
          </div>
        ))
      )}
    </div>

  );
}
