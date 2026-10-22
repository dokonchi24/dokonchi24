'use client';

import { useLang } from '@/components/providers/LangProvider';
import { formatDate, money, shortId } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { posCopy } from '@/components/pos/posCopy';
import type { PosCheckout } from '@/hooks/usePosCheckout';

/** Возврат чека целиком. Перенесён из PosPage. */
export function ReturnModal({ checkout }: { checkout: PosCheckout }) {
  const { t, lang } = useLang();
  const copy = posCopy[lang];
  const { returnModal, setReturnModal, recentSales, doReturn, returning } = checkout;

  return (
    <Modal open={returnModal} onClose={() => setReturnModal(false)} title={t('pos.returnTitle')} size="lg">
      <div className="space-y-3">
        <p className="text-sm text-gray-500">{t('pos.returnHint')}</p>
        {recentSales.length === 0 ? (
          <div className="text-center text-gray-400 py-8 text-sm">{t('pos.noReturns')}</div>
        ) : (
          <div className="divide-y divide-gray-100 max-h-96 overflow-auto rounded-lg border border-gray-200">
            {recentSales.map(sale => (
              <div key={sale.id} className="flex items-center justify-between px-4 py-3 hover:bg-gray-50">
                <div>
                  <div className="font-mono text-sm font-semibold text-gray-900">{money(sale.total)}</div>
                  <div className="font-mono text-xs text-gray-400">{formatDate(sale.createdAt)} · {shortId(sale.id)} · {sale.items.length} ta tovar</div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={sale.paymentMethod === 'CASH' ? 'success' : 'blue'}>
                    {sale.paymentMethod === 'CASH' ? t('pos.cash') : sale.paymentMethod === 'CARD' ? t('pos.card') : sale.paymentMethod === 'CREDIT' ? copy.debtSale : t('pos.transfer')}
                  </Badge>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => doReturn(sale.id)}
                    disabled={returning === sale.id}
                  >
                    {returning === sale.id ? '...' : t('sales.return')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
