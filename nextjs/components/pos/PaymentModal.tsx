'use client';

import { useLang } from '@/components/providers/LangProvider';
import { money } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { paymentOptions, posCopy } from '@/components/pos/posCopy';
import type { PosCart } from '@/hooks/usePosCart';
import type { PosCheckout } from '@/hooks/usePosCheckout';

/** Оформление оплаты в долг. Перенесено из PosPage. */
export function PaymentModal({ cart: posCart, checkout }: { cart: PosCart; checkout: PosCheckout }) {
  const { t, lang } = useLang();
  const copy = posCopy[lang];
  const { total } = posCart;
  const {
    debtModal, setDebtModal, debtCustomers, customerQuery, setCustomerQuery,
    selectedCustomer, setSelectedCustomer, newCustomer, setNewCustomer,
    createDebtCustomer, creatingCustomer, dueDate, setDueDate, paidNow, setPaidNow,
    paymentMethod, setPaymentMethod, completeDebtSale, completing,
  } = checkout;
  const PAYMENTS = paymentOptions(t);

  return (
    <Modal open={debtModal} onClose={() => setDebtModal(false)} title={copy.debtTitle} size="lg">
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-3">
          <div className="text-sm font-semibold text-gray-800">{copy.selectCustomer}</div>
          <input
            value={customerQuery}
            onChange={event => setCustomerQuery(event.target.value)}
            placeholder={copy.searchCustomer}
            className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
          <div className="max-h-48 overflow-auto rounded-xl border border-gray-200 divide-y divide-gray-100">
            {debtCustomers.filter(customer => `${customer.fullName} ${customer.phone}`.toLowerCase().includes(customerQuery.toLowerCase())).length === 0 ? (
              <div className="p-4 text-center text-sm text-gray-400">{copy.noCustomers}</div>
            ) : debtCustomers.filter(customer => `${customer.fullName} ${customer.phone}`.toLowerCase().includes(customerQuery.toLowerCase())).map(customer => (
              <button
                key={customer.id}
                onClick={() => setSelectedCustomer(customer)}
                className={`block w-full px-3 py-2.5 text-left text-sm ${selectedCustomer?.id === customer.id ? 'bg-indigo-50 text-indigo-800' : 'hover:bg-gray-50'}`}
              >
                <span className="block font-medium">{customer.fullName}</span>
                <span className="font-mono text-xs text-gray-400">{customer.phone}</span>
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-dashed border-gray-300 p-3 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-gray-400">{copy.newCustomer}</div>
            <input value={newCustomer.fullName} onChange={event => setNewCustomer(form => ({ ...form, fullName: event.target.value }))} placeholder={copy.customerName} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-400" />
            <input value={newCustomer.phone} onChange={event => setNewCustomer(form => ({ ...form, phone: event.target.value }))} placeholder={copy.phone} className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:border-indigo-400" />
            <label className="flex items-center gap-2 text-xs text-gray-500"><input type="checkbox" checked={newCustomer.smsConsent} onChange={event => setNewCustomer(form => ({ ...form, smsConsent: event.target.checked }))} />{copy.smsConsent}</label>
            <Button size="sm" variant="secondary" onClick={createDebtCustomer} disabled={creatingCustomer} className="w-full">{copy.createAndSelect}</Button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl bg-gray-50 p-4">
            <div className="text-xs uppercase tracking-wider text-gray-400">{copy.debtCustomer}</div>
            <div className="mt-1 font-semibold text-gray-900">{selectedCustomer?.fullName ?? '—'}</div>
            <div className="font-mono text-xs text-gray-400">{selectedCustomer?.phone}</div>
          </div>
          <label className="block text-sm font-medium text-gray-700">{copy.dueDate}<input type="date" value={dueDate} onChange={event => setDueDate(event.target.value)} className="mt-1 block w-full rounded-xl border border-gray-200 px-3.5 py-2.5 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200" /></label>
          <label className="block text-sm font-medium text-gray-700">{copy.paidNow}<input type="number" min="0" max={Math.max(0, total - 1)} value={paidNow} onChange={event => setPaidNow(event.target.value)} className="mt-1 block w-full rounded-xl border border-gray-200 px-3.5 py-2.5 font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200" /></label>
          {(Number(paidNow) || 0) > 0 && (
            <div>
              <div className="mb-1 text-sm font-medium text-gray-700">{t('pos.payment')}</div>
              <div className="grid grid-cols-3 gap-1.5">
                {PAYMENTS.map(option => (
                  <button key={option.value} onClick={() => setPaymentMethod(option.value)} className={`rounded-lg border py-2 text-sm font-semibold ${paymentMethod === option.value ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-gray-200 bg-white text-gray-500'}`}>{option.label}</button>
                ))}
              </div>
            </div>
          )}
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <div className="text-xs uppercase tracking-wider text-amber-600">{copy.remaining}</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-amber-900">{money(Math.max(0, total - (Number(paidNow) || 0)))}</div>
          </div>
          <Button onClick={completeDebtSale} disabled={completing || !selectedCustomer} variant="success" size="lg" className="w-full">{copy.confirmDebt}</Button>
        </div>
      </div>
    </Modal>
  );
}
