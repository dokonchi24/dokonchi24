'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { Customer } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

export interface OrderPrefill {
  productId?: string | null;
  partNumberRaw?: string | null;
  brand?: string | null;
  name?: string | null;
  price?: number | null;
}

interface CreateOrderModalProps {
  open: boolean;
  prefill: OrderPrefill | null;
  onClose: () => void;
  onCreated?: () => void;
}

/** Заказ детали под клиента. Позиция без товара в каталоге — основной сценарий. */
export function CreateOrderModal({ open, prefill, onClose, onCreated }: CreateOrderModalProps) {
  const { session } = useAuth();
  const { t } = useLang();
  const { show } = useNotice();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [newCustomer, setNewCustomer] = useState({ fullName: '', phone: '+998 ' });
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  const [partNumberRaw, setPartNumberRaw] = useState('');
  const [brand, setBrand] = useState('');
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [price, setPrice] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [prepaid, setPrepaid] = useState('0');
  const [expectedDate, setExpectedDate] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadCustomers = useCallback(async () => {
    if (!session?.accountId || !session.storeId) return;
    try {
      setCustomers(await api.customers.list(session.accountId, session.storeId, session.token, '', 100));
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }, [session, show]);

  // Форма открывается из кассы с подставленными артикулом и ценой найденной детали
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      void loadCustomers();
      setPartNumberRaw(prefill?.partNumberRaw ?? '');
      setBrand(prefill?.brand ?? '');
      setName(prefill?.name ?? '');
      setPrice(prefill?.price != null ? String(prefill.price) : '');
      setQuantity('1');
      setPurchasePrice('');
      setPrepaid('0');
      setExpectedDate('');
      setNote('');
      setCustomer(null);
      setCustomerQuery('');
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, prefill, loadCustomers]);

  async function createCustomer() {
    if (!session?.accountId || !session.storeId || !newCustomer.fullName.trim() || !newCustomer.phone.trim()) {
      show(t('common.fillFields'), 'warning');
      return;
    }
    setCreatingCustomer(true);
    try {
      const created = await api.customers.create(session.accountId, session.storeId, session.token, {
        fullName: newCustomer.fullName.trim(), phone: newCustomer.phone, smsConsent: false,
      });
      setCustomers(current => [...current, created].sort((a, b) => a.fullName.localeCompare(b.fullName)));
      setCustomer(created);
      setNewCustomer({ fullName: '', phone: '+998 ' });
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setCreatingCustomer(false);
    }
  }

  async function submit() {
    if (!session?.accountId || !session.storeId) return;
    const itemName = name.trim() || partNumberRaw.trim();
    const priceValue = Number(price) || 0;
    const quantityValue = Number(quantity.replace(',', '.')) || 0;
    if (!customer || !itemName || priceValue <= 0 || quantityValue <= 0) {
      show(t('orders.fillRequired'), 'warning');
      return;
    }
    setSaving(true);
    try {
      await api.customerOrders.create(session.accountId, session.storeId, session.token, {
        customerId: customer.id,
        items: [{
          productId: prefill?.productId ?? null,
          partNumberRaw: partNumberRaw.trim() || null,
          brand: brand.trim() || null,
          name: itemName,
          quantity: quantityValue,
          price: priceValue,
          purchasePrice: purchasePrice ? Number(purchasePrice) : null,
        }],
        prepaidAmount: Number(prepaid) || 0,
        expectedDate: expectedDate || null,
        note: note.trim() || null,
      });
      show(t('orders.created'), 'success');
      onCreated?.();
      onClose();
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  }

  const visibleCustomers = customers.filter(item =>
    `${item.fullName} ${item.phone}`.toLowerCase().includes(customerQuery.toLowerCase()));

  return (
    <Modal open={open} onClose={onClose} title={t('orders.createTitle')} size="lg">
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-3">
          <div className="text-sm font-semibold text-gray-800">{t('orders.selectCustomer')}</div>
          <input
            value={customerQuery}
            onChange={event => setCustomerQuery(event.target.value)}
            placeholder={t('orders.searchCustomer')}
            className="w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
          <div className="max-h-40 divide-y divide-gray-100 overflow-auto rounded-xl border border-gray-200">
            {visibleCustomers.length === 0 ? (
              <div className="p-4 text-center text-sm text-gray-400">—</div>
            ) : visibleCustomers.map(item => (
              <button
                key={item.id}
                onClick={() => setCustomer(item)}
                className={`block w-full px-3 py-2.5 text-left text-sm ${customer?.id === item.id ? 'bg-indigo-50 text-indigo-800' : 'hover:bg-gray-50'}`}
              >
                <span className="block font-medium">{item.fullName}</span>
                <span className="font-mono text-xs tabular-nums text-gray-400">{item.phone}</span>
              </button>
            ))}
          </div>

          <div className="space-y-2 rounded-xl border border-dashed border-gray-300 p-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-gray-400">{t('orders.newCustomer')}</div>
            <input
              value={newCustomer.fullName}
              onChange={event => setNewCustomer(form => ({ ...form, fullName: event.target.value }))}
              placeholder={t('orders.searchCustomer')}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-indigo-400 focus:outline-none"
            />
            <input
              value={newCustomer.phone}
              onChange={event => setNewCustomer(form => ({ ...form, phone: event.target.value }))}
              className="w-full rounded-lg border border-gray-200 px-3 py-2 font-mono text-sm tabular-nums focus:border-indigo-400 focus:outline-none"
            />
            <Button size="sm" variant="secondary" className="w-full" onClick={createCustomer} disabled={creatingCustomer}>
              {t('orders.newCustomer')}
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium text-gray-700">
              {t('parts.partNumber')}
              <input
                value={partNumberRaw}
                onChange={event => setPartNumberRaw(event.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 font-mono text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <label className="block text-sm font-medium text-gray-700">
              {t('parts.brand')}
              <input
                value={brand}
                onChange={event => setBrand(event.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </label>
          </div>
          <label className="block text-sm font-medium text-gray-700">
            {t('orders.partName')}
            <input
              value={name}
              onChange={event => setName(event.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-sm font-medium text-gray-700">
              {t('orders.quantity')}
              <input
                type="number" min="1" step="1" value={quantity}
                onChange={event => setQuantity(event.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 font-mono text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <label className="block text-sm font-medium text-gray-700">
              {t('orders.price')}
              <input
                type="number" min="0" value={price}
                onChange={event => setPrice(event.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 font-mono text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <label className="block text-sm font-medium text-gray-700">
              {t('orders.purchasePrice')}
              <input
                type="number" min="0" value={purchasePrice}
                onChange={event => setPurchasePrice(event.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 font-mono text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium text-gray-700">
              {t('orders.prepaid')}
              <input
                type="number" min="0" value={prepaid}
                onChange={event => setPrepaid(event.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 font-mono text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
              />
            </label>
            <label className="block text-sm font-medium text-gray-700">
              {t('orders.expectedDate')}
              <input
                type="date" value={expectedDate}
                onChange={event => setExpectedDate(event.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </label>
          </div>
          <label className="block text-sm font-medium text-gray-700">
            {t('orders.note')}
            <input
              value={note}
              onChange={event => setNote(event.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </label>
          <Button size="lg" className="w-full" onClick={submit} disabled={saving}>
            {saving ? t('common.loading') : t('orders.orderThis')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
