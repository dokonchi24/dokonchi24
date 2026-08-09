'use client';

import { useState, useEffect, useRef, useCallback, useEffectEvent } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { CartItem, InventoryItem, PaymentMethod, MetricSummary, Sale, Customer } from '@/lib/types';
import { money, qty, shortId, formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';

export default function PosPage() {
  const { session } = useAuth();
  const { t, lang } = useLang();
  const { show } = useNotice();
  const searchRef = useRef<HTMLInputElement>(null);

  const copy = {
    uz: {
      quickTitle: 'Tezkor tovarlar',
      quickHint: "Shtrixkodsiz yoki tez-tez sotiladigan tovarlar. Tovarlar bo'limida ⭐ bilan belgilang.",
      quickEmpty: "Tezkor tovarlar hali belgilanmagan.",
      quickAction: "Tovarlar bo'limida kerakli mahsulot yonidagi yulduzchani bosing.",
      openProducts: "Tovarlarni ochish",
      searchResults: 'Qidiruv natijalari',
      searching: 'Qidirilmoqda...',
      typeToSearch: "Nom yoki shtrixkod bo'yicha qidiring",
      debtSale: 'Qarzga sotish', debtTitle: 'Qarzga sotish', debtCustomer: 'Mijoz', selectCustomer: 'Mijozni tanlang',
      newCustomer: "Yangi mijoz", customerName: 'F.I.Sh.', phone: 'Telefon', dueDate: "To'lov muddati", paidNow: "Hozir to'landi",
      remaining: 'Qarz qoldig‘i', createAndSelect: "Yaratish va tanlash", noCustomers: "Mijozlar topilmadi", smsConsent: 'SMS eslatmasiga rozilik',
      confirmDebt: 'Qarzga sotuvni yakunlash', invalidDebt: 'Mijoz, muddat va qarz summasini tekshiring', searchCustomer: 'Ism yoki telefon',
    },
    ru: {
      quickTitle: 'Быстрые товары',
      quickHint: 'Товары без штрихкода и часто продаваемые позиции. Закрепляйте их звёздочкой в разделе «Товары».',
      quickEmpty: 'Быстрые товары пока не настроены.',
      quickAction: 'Откройте раздел «Товары» и нажмите звёздочку возле нужной позиции.',
      openProducts: 'Открыть товары',
      searchResults: 'Результаты поиска',
      searching: 'Ищем...',
      typeToSearch: 'Введите название или отсканируйте штрихкод',
      debtSale: 'Продать в долг', debtTitle: 'Продажа в долг', debtCustomer: 'Клиент', selectCustomer: 'Выберите клиента',
      newCustomer: 'Новый клиент', customerName: 'ФИО', phone: 'Телефон', dueDate: 'Срок оплаты', paidNow: 'Оплачено сейчас',
      remaining: 'Остаток долга', createAndSelect: 'Создать и выбрать', noCustomers: 'Клиенты не найдены', smsConsent: 'Согласие на SMS-напоминания',
      confirmDebt: 'Оформить продажу в долг', invalidDebt: 'Проверьте клиента, срок и сумму долга', searchCustomer: 'ФИО или телефон',
    },
    en: {
      quickTitle: 'Quick products',
      quickHint: 'Barcode-free and frequently sold items. Pin them with the star in Products.',
      quickEmpty: 'No quick products have been configured yet.',
      quickAction: 'Open Products and click the star next to an item.',
      openProducts: 'Open products',
      searchResults: 'Search results',
      searching: 'Searching...',
      typeToSearch: 'Enter a name or scan a barcode',
      debtSale: 'Sell on credit', debtTitle: 'Credit sale', debtCustomer: 'Customer', selectCustomer: 'Select a customer',
      newCustomer: 'New customer', customerName: 'Full name', phone: 'Phone', dueDate: 'Due date', paidNow: 'Paid now',
      remaining: 'Outstanding', createAndSelect: 'Create and select', noCustomers: 'No customers found', smsConsent: 'Consent to SMS reminders',
      confirmDebt: 'Complete credit sale', invalidDebt: 'Check customer, due date, and debt amount', searchCustomer: 'Name or phone',
    },
  }[lang];

  const [quickProducts, setQuickProducts] = useState<InventoryItem[]>([]);
  const [searchResults, setSearchResults] = useState<InventoryItem[]>([]);
  const [quickLoading, setQuickLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const searchSequenceRef = useRef(0);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [query, setQuery] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [discount, setDiscount] = useState(0);
  const [completing, setCompleting] = useState(false);
  const [debtModal, setDebtModal] = useState(false);
  const [debtCustomers, setDebtCustomers] = useState<Customer[]>([]);
  const [customerQuery, setCustomerQuery] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [dueDate, setDueDate] = useState('');
  const [paidNow, setPaidNow] = useState('0');
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ fullName: '', phone: '+998 ', smsConsent: false });

  const [todayStats, setTodayStats] = useState<MetricSummary | null>(null);
  const [returnModal, setReturnModal] = useState(false);
  const [recentSales, setRecentSales] = useState<Sale[]>([]);
  const [returning, setReturning] = useState<string | null>(null);

  const [weightModal, setWeightModal] = useState<{ item: InventoryItem; input: string } | null>(null);
  // Текст полей количества/скидки на время редактирования — иначе «0» + «13» даёт «013»
  const [qtyDraft, setQtyDraft] = useState<{ id: string; text: string } | null>(null);
  const [discountDraft, setDiscountDraft] = useState<string | null>(null);
  const weightInputRef = useRef<HTMLInputElement>(null);

  const loadQuickProducts = useCallback(async () => {
    if (!session?.accountId || !session?.storeId) return;
    setQuickLoading(true);
    try {
      const data = await api.inventory.quickAccess(session.accountId, session.storeId, session.token);
      setQuickProducts(data);
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setQuickLoading(false);
    }
  }, [session, show]);

  const loadTodayStats = useCallback(async () => {
    if (!session?.accountId || !session?.storeId) return;
    try {
      const stats = await api.sales.todayStats(session.accountId, session.storeId, session.token);
      setTodayStats(stats);
    } catch {
      // non-critical
    }
  }, [session]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadQuickProducts();
      void loadTodayStats();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadQuickProducts, loadTodayStats]);
  useEffect(() => { searchRef.current?.focus(); }, []);

  /* ---------- поиск и плитки ---------- */

  const isParts = session?.storeEngine === 'AUTO_PARTS';

  const q = query.trim();

  useEffect(() => {
    if (!q || !session?.accountId || !session.storeId) return;
    const sequence = ++searchSequenceRef.current;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const results = await api.inventory.search(session.accountId, session.storeId, session.token, q, 24);
        if (sequence === searchSequenceRef.current) setSearchResults(results);
      } catch (err) {
        if (sequence === searchSequenceRef.current) show((err as Error).message, 'error');
      } finally {
        if (sequence === searchSequenceRef.current) setSearching(false);
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [q, session, show]);

  /* ---------- корзина ---------- */

  function addToCart(item: InventoryItem, amount: number) {
    setCart(prev => {
      const existing = prev.find(c => c.productId === item.productId);
      if (existing) {
        return prev.map(c =>
          c.productId === item.productId ? { ...c, quantity: c.quantity + amount } : c
        );
      }
      return [...prev, {
        productId: item.productId,
        barcode: item.barcode ?? '',
        name: item.name,
        salePrice: item.salePrice,
        quantity: amount,
      }];
    });
  }

  function pickItem(item: InventoryItem) {
    if (item.quantity <= 0) {
      show(`${t('pos.noStock')}: ${item.name}`, 'error');
      return;
    }
    if (item.productType === 'WEIGHT') {
      setWeightModal({ item, input: '' });
      setTimeout(() => weightInputRef.current?.focus(), 50);
      return;
    }
    addToCart(item, 1);
    setQuery('');
    searchRef.current?.focus();
  }

  // Enter в поиске: точный штрихкод → добавить; иначе первый результат
  async function onSearchEnter() {
    const code = query.trim();
    if (!code) return;
    const exact = searchResults.find(i => i.barcode === code);
    if (exact) { setQuery(''); pickItem(exact); return; }
    if (!session?.accountId || !session.storeId) return;
    setSearching(true);
    try {
      const results = await api.inventory.search(session.accountId, session.storeId, session.token, code, 24);
      const match = results.find(item => item.barcode === code) ?? results[0];
      if (match) {
        setQuery('');
        setSearchResults([]);
        pickItem(match);
      } else {
        show(`${t('pos.notFound')}: ${code}`, 'error');
        setQuery('');
      }
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setSearching(false);
    }
  }

  function confirmWeight() {
    if (!weightModal) return;
    const raw = parseFloat(weightModal.input.replace(',', '.'));
    if (!raw || raw <= 0) {
      show(t('pos.invalidQuantity'), 'error');
      weightInputRef.current?.focus();
      return;
    }
    const amount = weightModal.item.productType === 'PIECE' ? Math.round(raw) : raw;
    addToCart(weightModal.item, amount);
    setWeightModal(null);
    setQuery('');
    searchRef.current?.focus();
  }

  function updateQty(productId: string, value: number) {
    setCart(prev => prev.map(c => c.productId === productId ? { ...c, quantity: value } : c));
  }

  function stepQty(productId: string, delta: number) {
    setCart(prev => prev
      .map(c => c.productId === productId ? { ...c, quantity: Math.round((c.quantity + delta) * 1000) / 1000 } : c)
      .filter(c => c.quantity > 0));
  }

  function finalizeQty(productId: string) {
    setCart(prev => {
      const item = prev.find(c => c.productId === productId);
      if (item && item.quantity <= 0) {
        return prev.filter(c => c.productId !== productId);
      }
      return prev;
    });
  }

  function removeItem(productId: string) {
    setCart(prev => prev.filter(c => c.productId !== productId));
  }

  const subtotal = cart.reduce((s, c) => s + c.salePrice * c.quantity, 0);
  const total = Math.max(0, subtotal - discount);

  async function completeSale() {
    if (!cart.length) { show(t('pos.empty'), 'warning'); return; }
    if (!session?.accountId || !session?.storeId) return;
    setCompleting(true);
    try {
      await api.sales.complete(session.accountId, session.storeId, session.token, {
        paymentMethod,
        discountTotal: discount,
        items: cart.map(c => ({ productId: c.productId, quantity: c.quantity })),
      });
      show(t('pos.saleComplete'), 'success');
      setCart([]);
      setDiscount(0);
      await loadQuickProducts();
      await loadTodayStats();
      searchRef.current?.focus();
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
    setSelectedCustomer(null);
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
      setSelectedCustomer(customer);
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
      });
      show(t('pos.saleComplete'), 'success');
      setDebtModal(false);
      setCart([]);
      setDiscount(0);
      await loadQuickProducts();
      await loadTodayStats();
      searchRef.current?.focus();
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setCompleting(false);
    }
  }
  const completeSaleShortcut = useEffectEvent(() => { void completeSale(); });

  // Горячие клавиши. На Mac F-клавиши требуют Fn, поэтому дублируем:
  // поиск — F2, "/" или ⌘K / Ctrl+K; оплата — F4 или ⌘Enter / Ctrl+Enter.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const inField = e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);
      const mod = e.metaKey || e.ctrlKey;
      if (e.key === 'F2' || (e.key === '/' && !inField) || (mod && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
      if (e.key === 'F4' || (mod && e.key === 'Enter')) {
        e.preventDefault();
        completeSaleShortcut();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  /* ---------- возврат ---------- */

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
      await loadQuickProducts();
      await loadTodayStats();
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setReturning(null);
    }
  }

  const visibleProducts = q ? searchResults : quickProducts;

  const PAYMENTS: { value: PaymentMethod; label: string }[] = [
    { value: 'CASH', label: t('pos.cash') },
    { value: 'CARD', label: t('pos.card') },
    { value: 'TRANSFER', label: t('pos.transfer') },
  ];

  return (
    <div className="flex min-h-full flex-col lg:h-full lg:min-h-0 lg:overflow-hidden">

      {/* Статус-бар дня: тёмное табло в чековом стиле */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 sm:px-6 py-2.5 flex-shrink-0 font-mono text-xs sm:text-sm tracking-wider uppercase text-indigo-300" style={{ background: '#1e1b4b' }}>
        <span className="text-indigo-400/60">{t('common.today')}</span>
        <span>{t('analytics.checks')}: <b className="text-white font-semibold">{todayStats?.checks ?? '—'}</b></span>
        <span>{t('analytics.revenue')}: <b className="text-green-400 font-semibold">{todayStats ? money(todayStats.revenue) : '—'}</b></span>
        <span className="hidden sm:inline">{t('sales.profit')}: <b className="text-indigo-300 font-semibold">{todayStats ? money(todayStats.grossProfit) : '—'}</b></span>
        <span className="ml-auto hidden lg:flex items-center gap-3 text-indigo-400/50 normal-case tracking-normal">
          <span><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-indigo-200">⌘K</kbd>/<kbd className="px-1.5 py-0.5 rounded bg-white/10 text-indigo-200">F2</kbd> {t('pos.searchShortcut')}</span>
          <span><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-indigo-200">⌘↵</kbd>/<kbd className="px-1.5 py-0.5 rounded bg-white/10 text-indigo-200">F4</kbd> {t('pos.payShortcut')}</span>
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">

        {/* Левая колонка: сканер/поиск + плитки товаров */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col border-r border-gray-200 bg-white lg:overflow-hidden">

          {/* Универсальный ввод: сканер + поиск по названию */}
          <div className="px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 flex-shrink-0">
            <div className="relative">
              <svg className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
              </svg>
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={e => {
                  const value = e.target.value;
                  setQuery(value);
                  if (!value.trim()) {
                    searchSequenceRef.current += 1;
                    setSearchResults([]);
                    setSearching(false);
                  }
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter') { e.preventDefault(); void onSearchEnter(); }
                  if (e.key === 'Escape') { setQuery(''); setSearchResults([]); }
                }}
                placeholder={isParts
                  ? "Artikul · kross-nomer · nomi · mashina..."
                  : `${t('pos.barcode')} · ${t('common.search')}...`}
                className="w-full pl-12 pr-4 py-3.5 text-lg border border-gray-300 rounded-xl bg-white focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                autoComplete="off"
              />
              {query && (
                <button
                  onClick={() => { setQuery(''); setSearchResults([]); searchRef.current?.focus(); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 text-lg leading-none"
                  aria-label={t('pos.clear')}
                >×</button>
              )}
            </div>
          </div>

          <div className="px-4 sm:px-6 pt-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="font-semibold text-gray-900">{q ? copy.searchResults : copy.quickTitle}</h2>
              <p className="text-xs text-gray-500 mt-0.5">{q ? copy.typeToSearch : copy.quickHint}</p>
            </div>
            {searching && <span className="text-xs text-indigo-500 font-medium whitespace-nowrap">{copy.searching}</span>}
          </div>

          {/* Быстрые товары или ограниченные результаты серверного поиска */}
          <div className="min-h-0 flex-1 p-4 sm:p-6 lg:overflow-auto">
            {!q && quickLoading ? (
              <div className="flex items-center justify-center h-full text-gray-400 text-sm py-10">
                {t('common.loading')}
              </div>
            ) : !q && quickProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-12 px-4">
                <div className="text-3xl mb-3">⭐</div>
                <div className="font-medium text-gray-700">{copy.quickEmpty}</div>
                <div className="text-sm text-gray-400 mt-1 max-w-md">{copy.quickAction}</div>
                <Link href="/products" className="mt-4 text-sm font-semibold text-indigo-600 hover:underline">
                  {copy.openProducts} →
                </Link>
              </div>
            ) : q && !searching && searchResults.length === 0 ? (
              <div className="flex items-center justify-center h-full text-gray-400 text-sm py-10">
                {t('pos.notFound')}: &laquo;{query}&raquo;
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                {visibleProducts.map((item, i) => {
                  const out = item.quantity <= 0;
                  const low = !out && item.quantity <= 5;
                  const first = q.length > 0 && i === 0;
                  return (
                    <button
                      key={item.productId}
                      onClick={() => pickItem(item)}
                      disabled={out}
                      className={`relative text-left rounded-xl border p-3 transition-all select-none
                        ${out
                          ? 'border-gray-100 bg-gray-50 opacity-50 cursor-not-allowed'
                          : first
                            ? 'border-indigo-400 ring-2 ring-indigo-200 bg-indigo-50/40 hover:-translate-y-0.5'
                            : 'border-gray-200 bg-white hover:border-indigo-300 hover:-translate-y-0.5 hover:shadow-md hover:shadow-indigo-100'
                        }`}
                    >
                      <div className="text-sm font-medium text-gray-800 leading-snug line-clamp-2 mb-1.5">{item.name}</div>
                      {isParts && (
                        <div className="font-mono text-[11px] text-gray-500 mb-1.5 leading-relaxed">
                          {item.brand && <span className="text-gray-700 font-semibold">{item.brand}</span>}
                          {item.brand && item.partNumber && ' · '}
                          {item.partNumber}
                          {item.fitment && <span className="block text-gray-400 truncate">{item.fitment}</span>}
                        </div>
                      )}
                      <div className="flex items-end justify-between gap-2">
                        <span className="font-mono text-sm font-semibold text-indigo-600">{money(item.salePrice)}</span>
                        <span className={`font-mono text-xs ${out ? 'text-red-500' : low ? 'text-yellow-600' : 'text-gray-400'}`}>
                          {out ? t('pos.out') : qty(item.quantity, item.unit === 'PCS' ? '' : item.unit.toLowerCase())}
                        </span>
                      </div>
                      {isParts && item.shelf ? (
                        <span className="absolute top-2 right-2 font-mono text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-500 border border-indigo-100">{item.shelf}</span>
                      ) : item.productType === 'WEIGHT' && (
                        <span className="absolute top-2 right-2 font-mono text-[10px] px-1.5 py-0.5 rounded bg-violet-100 text-violet-600">kg</span>
                      )}
                      {first && (
                        <span className="absolute -top-2 left-2 font-mono text-[10px] px-1.5 py-0.5 rounded bg-indigo-600 text-white">Enter ↵</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Правая панель: чек */}
        <div className="flex w-full flex-shrink-0 flex-col border-t border-gray-200 bg-gray-50 lg:h-full lg:min-h-0 lg:w-[380px] lg:overflow-hidden lg:border-t-0">

          {/* Шапка чека */}
          <div className="px-5 py-3 border-b border-dashed border-gray-300 flex items-center justify-between flex-shrink-0 bg-white">
            <span className="font-mono text-[11px] tracking-[0.2em] uppercase text-gray-400">{t('pos.cart')}</span>
            <span className="font-mono text-[11px] text-gray-400">{cart.length} {t('common.product').toLowerCase()}</span>
          </div>

          {/* Строки чека */}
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
                      <div className="font-mono text-[11px] text-gray-400">{money(item.salePrice)} × {qty(item.quantity)}</div>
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
              <Button onClick={() => { setCart([]); setDiscount(0); }} variant="secondary" size="sm">
                {t('pos.clear')}
              </Button>
              <Button onClick={openReturnModal} variant="danger" size="sm">
                {t('sales.return')}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Модалка веса/количества */}
      {weightModal && (() => {
        const isWeight = weightModal.item.productType === 'WEIGHT';
        const unit = weightModal.item.unit.toLowerCase();
        return (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center" onClick={() => { setWeightModal(null); searchRef.current?.focus(); }}>
            <div className="bg-white rounded-2xl shadow-xl p-7 w-80" onClick={e => e.stopPropagation()}>
              <div className="text-lg font-semibold text-gray-900 mb-1">{weightModal.item.name}</div>
              <div className="font-mono text-sm text-gray-400 mb-5">
                {t('common.stock')}: {qty(weightModal.item.quantity)} {unit}
              </div>
              <label className="text-sm text-gray-500 mb-2 block">
                {t('products.quantity')} ({isWeight ? unit : t('products.pcs')}):
              </label>
              <input
                ref={weightInputRef}
                type="number"
                min={isWeight ? '0.001' : '1'}
                step={isWeight ? '0.001' : '1'}
                placeholder={isWeight ? `0.000 ${unit}` : '1'}
                value={weightModal.input}
                onChange={e => setWeightModal(m => m ? { ...m, input: e.target.value } : null)}
                onKeyDown={e => {
                  if (e.key === 'Enter') { e.preventDefault(); confirmWeight(); }
                  if (e.key === 'Escape') { setWeightModal(null); searchRef.current?.focus(); }
                }}
                className="w-full px-4 py-3 text-xl font-mono border-2 border-indigo-400 rounded-xl focus:outline-none focus:border-indigo-600 text-center"
              />
              <div className="flex gap-3 mt-5">
                <button
                  onClick={() => { setWeightModal(null); searchRef.current?.focus(); }}
                  className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-medium hover:bg-gray-50"
                >
                  {t('common.cancel')}
                </button>
                <button
                  onClick={confirmWeight}
                  className="flex-1 py-3 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700"
                >
                  {t('common.add')}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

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

      {/* Модалка возврата */}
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
    </div>
  );
}
