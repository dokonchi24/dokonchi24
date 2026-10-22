'use client';

import { useCallback, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { CartItem, Customer, MetricSummary, PaymentMethod, PriceTier, Sale } from '@/lib/types';
import { posCopy } from '@/components/pos/posCopy';

interface UsePosCheckoutOptions {
  cart: CartItem[];
  discount: number;
  total: number;
  /** Очистить корзину после успешной продажи. */
  clearCart: () => void;
  /** Перечитать остатки на экране движка. */
  refreshStock: () => Promise<void> | void;
  /** Вернуть фокус в строку поиска. */
  focusSearch: () => void;
  /** Тариф цены (движок AUTO_PARTS). Не передан — бэкенд считает по рознице. */
  priceTier?: PriceTier;
  /** Вызывается, когда кассир выбрал клиента в оформлении долга. */
  onCustomerSelected?: (customer: Customer | null) => void;
}

/**
 * Оплата, продажа в долг, возврат чека и статистика дня.
 * Вынесено из app/(dashboard)/pos/page.tsx без изменений логики.
 */
export function usePosCheckout({
  cart,
  discount,
  total,
  clearCart,
  refreshStock,
  focusSearch,
  priceTier,
  onCustomerSelected,
}: UsePosCheckoutOptions) {
  const { session } = useAuth();
  const { t, lang } = useLang();
  const { show } = useNotice();
  const copy = posCopy[lang];

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [completing, setCompleting] = useState(false);

  const [debtModal, setDebtModal] = useState(false);
  const [debtCustomers, setDebtCustomers] = useState<Customer[]>([]);
  const [customerQuery, setCustomerQuery] = useState('');
  const [selectedCustomer, setSelectedCustomerState] = useState<Customer | null>(null);
  const [dueDate, setDueDate] = useState('');
  const [paidNow, setPaidNow] = useState('0');
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ fullName: '', phone: '+998 ', smsConsent: false });

  const [todayStats, setTodayStats] = useState<MetricSummary | null>(null);
  const [returnModal, setReturnModal] = useState(false);
  const [recentSales, setRecentSales] = useState<Sale[]>([]);
  const [returning, setReturning] = useState<string | null>(null);

  /** Выбор клиента кассиром — событие, а не эффект: движок запчастей поднимает по нему тариф. */
  function selectCustomer(customer: Customer | null) {
    setSelectedCustomerState(customer);
    onCustomerSelected?.(customer);
  }

  const loadTodayStats = useCallback(async () => {
    if (!session?.accountId || !session?.storeId) return;
    try {
      const stats = await api.sales.todayStats(session.accountId, session.storeId, session.token);
      setTodayStats(stats);
    } catch {
      // non-critical
    }
  }, [session]);

  async function completeSale() {
    if (!cart.length) { show(t('pos.empty'), 'warning'); return; }
    if (!session?.accountId || !session?.storeId) return;
    setCompleting(true);
    try {
      await api.sales.complete(session.accountId, session.storeId, session.token, {
        paymentMethod,
        discountTotal: discount,
        items: cart.map(c => ({ productId: c.productId, quantity: c.quantity })),
        ...(priceTier ? { priceTier } : {}),
      });
      show(t('pos.saleComplete'), 'success');
      clearCart();
      await refreshStock();
      await loadTodayStats();
      focusSearch();
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setCompleting(false);
    }
  }

  async function openDebtSale() {
    if (!cart.length) { show(t('pos.empty'), 'warning'); return; }
    if (!session?.accountId || !session.storeId) return;
    const date = new Date();
    date.setDate(date.getDate() + 7);
    setDueDate(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`);
    setPaidNow('0');
    setSelectedCustomerState(null);
    setCustomerQuery('');
    setDebtModal(true);
    try {
      setDebtCustomers(await api.customers.list(session.accountId, session.storeId, session.token, '', 100));
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }

  async function createDebtCustomer() {
    if (!session?.accountId || !session.storeId || !newCustomer.fullName.trim() || !newCustomer.phone.trim()) {
      show(t('common.fillFields'), 'warning');
      return;
    }
    setCreatingCustomer(true);
    try {
      const customer = await api.customers.create(session.accountId, session.storeId, session.token, {
        fullName: newCustomer.fullName.trim(), phone: newCustomer.phone,
        smsConsent: newCustomer.smsConsent,
      });
      setDebtCustomers(current => [...current, customer].sort((a, b) => a.fullName.localeCompare(b.fullName)));
      selectCustomer(customer);
      setNewCustomer({ fullName: '', phone: '+998 ', smsConsent: false });
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setCreatingCustomer(false);
    }
  }

  async function completeDebtSale() {
    const initialPayment = Number(paidNow) || 0;
    if (!selectedCustomer || !dueDate || initialPayment < 0 || initialPayment >= total) {
      show(copy.invalidDebt, 'warning');
      return;
    }
    if (!session?.accountId || !session.storeId) return;
    setCompleting(true);
    try {
      await api.sales.complete(session.accountId, session.storeId, session.token, {
        paymentMethod,
        discountTotal: discount,
        items: cart.map(item => ({ productId: item.productId, quantity: item.quantity })),
        customerId: selectedCustomer.id,
        dueDate,
        paidAmount: initialPayment,
        ...(priceTier ? { priceTier } : {}),
      });
      show(t('pos.saleComplete'), 'success');
      setDebtModal(false);
      clearCart();
      await refreshStock();
      await loadTodayStats();
      focusSearch();
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setCompleting(false);
    }
  }

  async function openReturnModal() {
    if (!session?.accountId || !session?.storeId) return;
    try {
      const result = await api.sales.page(session.accountId, session.storeId, session.token, { page: 0, size: 30 });
      setRecentSales(result.items.filter(s => s.status === 'COMPLETED'));
      setReturnModal(true);
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }

  async function doReturn(saleId: string) {
    if (!session?.accountId || !session?.storeId) return;
    setReturning(saleId);
    try {
      await api.sales.returnSale(session.accountId, session.storeId, saleId, session.token);
      show(t('sales.returnDone'), 'success');
      setReturnModal(false);
      await refreshStock();
      await loadTodayStats();
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setReturning(null);
    }
  }

  return {
    paymentMethod,
    setPaymentMethod,
    completing,
    todayStats,
    loadTodayStats,
    completeSale,

    debtModal,
    setDebtModal,
    debtCustomers,
    customerQuery,
    setCustomerQuery,
    selectedCustomer,
    setSelectedCustomer: selectCustomer,
    dueDate,
    setDueDate,
    paidNow,
    setPaidNow,
    creatingCustomer,
    newCustomer,
    setNewCustomer,
    openDebtSale,
    createDebtCustomer,
    completeDebtSale,

    returnModal,
    setReturnModal,
    recentSales,
    returning,
    openReturnModal,
    doReturn,
  };
}

export type PosCheckout = ReturnType<typeof usePosCheckout>;
