'use client';

import { useState, useEffect, useRef, useCallback, useEffectEvent } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { InventoryItem } from '@/lib/types';
import { money, qty } from '@/lib/utils';
import { usePosCart } from '@/hooks/usePosCart';
import { usePosCheckout } from '@/hooks/usePosCheckout';
import { PaymentModal } from '@/components/pos/PaymentModal';
import { ReceiptPanel } from '@/components/pos/ReceiptPanel';
import { ReturnModal } from '@/components/pos/ReturnModal';
import { WeightModal } from '@/components/pos/WeightModal';
import { posCopy } from '@/components/pos/posCopy';
import { looksLikeBuyerCode } from '@/lib/buyer-code';

/** Касса продуктового магазина — сценарий движка GROCERY, перенесённый из PosPage. */
export function GroceryPos() {
  const { session } = useAuth();
  const { t, lang } = useLang();
  const { show } = useNotice();
  const searchRef = useRef<HTMLInputElement>(null);
  const weightInputRef = useRef<HTMLInputElement>(null);

  const copy = posCopy[lang];

  const [quickProducts, setQuickProducts] = useState<InventoryItem[]>([]);
  const [searchResults, setSearchResults] = useState<InventoryItem[]>([]);
  const [quickLoading, setQuickLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const searchSequenceRef = useRef(0);
  const [query, setQuery] = useState('');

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

  const cart = usePosCart();
  const { addToCart, weightModal, setWeightModal } = cart;

  const checkout = usePosCheckout({
    cart: cart.cart,
    discount: cart.discount,
    total: cart.total,
    clearCart: cart.clear,
    refreshStock: loadQuickProducts,
    focusSearch: () => searchRef.current?.focus(),
  });
  const { completeSale, todayStats, loadTodayStats } = checkout;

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
      } else if (looksLikeBuyerCode(code)) {
        // не товар, а код покупателя: сканер один, поле ввода одно
        setQuery('');
        setSearchResults([]);
        await checkout.linkBuyerByCode(code);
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

  const visibleProducts = q ? searchResults : quickProducts;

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

        <ReceiptPanel cart={cart} checkout={checkout} />
      </div>

      {/* Модалка веса/количества */}
      {weightModal && (
        <WeightModal
          draft={weightModal}
          inputRef={weightInputRef}
          onChange={input => setWeightModal(m => m ? { ...m, input } : null)}
          onCancel={() => { setWeightModal(null); searchRef.current?.focus(); }}
          onConfirm={confirmWeight}
        />
      )}

      <PaymentModal cart={cart} checkout={checkout} />

      {/* Модалка возврата */}
      <ReturnModal checkout={checkout} />
    </div>
  );
}
