'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { InventoryItem, PartsSearchItem, PriceTier, StorageCellSelection, StorageRack } from '@/lib/types';
import { money, qty } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { priceForTier, usePosCart } from '@/hooks/usePosCart';
import { usePosCheckout } from '@/hooks/usePosCheckout';
import { PaymentModal } from '@/components/pos/PaymentModal';
import { ReceiptPanel } from '@/components/pos/ReceiptPanel';
import { ReturnModal } from '@/components/pos/ReturnModal';
import { WeightModal } from '@/components/pos/WeightModal';
import { CreateOrderModal, type OrderPrefill } from '@/components/orders/CreateOrderModal';
import { RackLocationMap } from '@/components/storage/RackLocationMap';
import { RackCellPicker } from '@/components/storage/RackCellPicker';
import { Modal } from '@/components/ui/Modal';
import { looksLikeBuyerCode } from '@/lib/buyer-code';

/** Строка выдачи: позиция склада плюс номер, по которому она совпала. */
type PartRow = InventoryItem & { matchedNumber: string | null };

interface LocationDraft {
  item: InventoryItem;
  value: StorageCellSelection | null;
}

/** Касса автозапчастей: поиск по артикулу вместо плитки быстрых товаров. */
export function AutoPartsPos() {
  const { session } = useAuth();
  const { t } = useLang();
  const { show } = useNotice();
  const searchRef = useRef<HTMLInputElement>(null);
  const weightInputRef = useRef<HTMLInputElement>(null);
  const searchSequenceRef = useRef(0);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PartsSearchItem[]>([]);
  const [analogs, setAnalogs] = useState<{ anchorId: string; items: InventoryItem[] }>({ anchorId: '', items: [] });
  const [searching, setSearching] = useState(false);
  const [priceTier, setPriceTier] = useState<PriceTier>('RETAIL');
  const [orderPrefill, setOrderPrefill] = useState<OrderPrefill | null>(null);
  const [racks, setRacks] = useState<StorageRack[]>([]);
  const [locationDraft, setLocationDraft] = useState<LocationDraft | null>(null);
  const [locationSaving, setLocationSaving] = useState(false);

  const cart = usePosCart();
  const { addToCart, applyPriceTier, weightModal, setWeightModal } = cart;

  const checkout = usePosCheckout({
    cart: cart.cart,
    discount: cart.discount,
    total: cart.total,
    clearCart: cart.clear,
    refreshStock: refreshResults,
    focusSearch: () => searchRef.current?.focus(),
    priceTier,
    // Клиента выбирают в оформлении долга; для СТО тариф поднимается сам
    onCustomerSelected: customer => {
      if (customer?.wholesale && priceTier !== 'WHOLESALE') {
        switchTier('WHOLESALE');
        show(t('parts.tierAutoWholesale'), 'info');
      }
    },
  });
  const { completeSale, todayStats, loadTodayStats } = checkout;

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadTodayStats(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadTodayStats]);
  useEffect(() => { searchRef.current?.focus(); }, []);
  useEffect(() => {
    if (!session?.accountId || !session.storeId) return;
    let cancelled = false;
    api.storageRacks.list(session.accountId, session.storeId, session.token)
      .then(items => { if (!cancelled) setRacks(items); })
      .catch(err => { if (!cancelled) show((err as Error).message, 'error'); });
    return () => { cancelled = true; };
  }, [session, show]);

  /* ---------- поиск по артикулу ---------- */

  const q = query.trim();

  useEffect(() => {
    if (!q || !session?.accountId || !session.storeId) return;
    const sequence = ++searchSequenceRef.current;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const found = await api.inventory.partsSearch(session.accountId, session.storeId, session.token, q, 30);
        if (sequence === searchSequenceRef.current) setResults(found);
      } catch (err) {
        if (sequence === searchSequenceRef.current) show((err as Error).message, 'error');
      } finally {
        if (sequence === searchSequenceRef.current) setSearching(false);
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [q, session, show]);

  const exactMatches = results.filter(r => r.matchType === 'EXACT_PART_NUMBER' || r.matchType === 'BARCODE');
  const crossMatches = results.filter(r => r.matchType === 'CROSS_NUMBER');
  const textMatches = results.filter(r => r.matchType === 'TEXT');
  const anchorId = exactMatches[0]?.productId ?? null;

  // К точному совпадению подтягиваем взаимозаменяемые детали — их продавцу и спрашивают
  useEffect(() => {
    if (!anchorId || !session?.accountId || !session.storeId) return;
    let cancelled = false;
    api.inventory.analogs(session.accountId, session.storeId, session.token, anchorId)
      .then(found => { if (!cancelled) setAnalogs({ anchorId, items: found }); })
      .catch(() => { if (!cancelled) setAnalogs({ anchorId, items: [] }); });
    return () => { cancelled = true; };
  }, [anchorId, session]);

  const listed = new Set(results.map(r => r.productId));
  const analogRows: PartRow[] = [
    ...crossMatches.map(row => ({ ...row, matchedNumber: row.matchedNumber })),
    ...(anchorId && analogs.anchorId === anchorId ? analogs.items : [])
      .filter(row => !listed.has(row.productId))
      .map(row => ({ ...row, matchedNumber: row.partNumber ?? null })),
  ];

  async function refreshResults() {
    if (!q || !session?.accountId || !session.storeId) return;
    try {
      setResults(await api.inventory.partsSearch(session.accountId, session.storeId, session.token, q, 30));
    } catch {
      // остатки обновятся при следующем поиске
    }
  }

  function resetSearch() {
    setQuery('');
    setResults([]);
    searchSequenceRef.current += 1;
  }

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
    addToCart(item, 1, priceTier);
    resetSearch();
    searchRef.current?.focus();
  }

  // Enter в строке ввода: точный штрихкод → добавить, иначе самое сильное совпадение
  async function onSearchEnter() {
    const code = query.trim();
    if (!code) return;
    const known = results.find(item => item.barcode === code) ?? results[0];
    if (known) { pickItem(known); return; }
    if (!session?.accountId || !session.storeId) return;
    setSearching(true);
    try {
      const found = await api.inventory.partsSearch(session.accountId, session.storeId, session.token, code, 30);
      const match = found.find(item => item.barcode === code) ?? found[0];
      if (match) {
        pickItem(match);
      } else if (looksLikeBuyerCode(code)) {
        // не деталь, а код покупателя: сканер один, поле ввода одно
        resetSearch();
        await checkout.linkBuyerByCode(code);
      } else {
        show(`${t('pos.notFound')}: ${code}`, 'error');
        setResults([]);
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
    addToCart(weightModal.item, amount, priceTier);
    setWeightModal(null);
    resetSearch();
    searchRef.current?.focus();
  }

  /* ---------- тариф цены ---------- */

  /** Заказ детали под клиента: из строки поиска или из пустой выдачи. */
  function orderPart(item?: InventoryItem) {
    setOrderPrefill({
      productId: item?.productId ?? null,
      partNumberRaw: item?.partNumber ?? (item ? null : q || null),
      brand: item?.brand ?? null,
      name: item?.name ?? null,
      price: item?.salePrice ?? null,
    });
  }

  function switchTier(tier: PriceTier) {
    setPriceTier(tier);
    applyPriceTier(tier);
  }

  function openLocationPicker(item: InventoryItem) {
    setLocationDraft({
      item,
      value: item.location ? {
        rackId: item.location.rackId,
        level: item.location.level,
        cell: item.location.cell,
      } : null,
    });
  }

  async function saveLocation() {
    if (!locationDraft || !session?.accountId || !session.storeId) return;
    setLocationSaving(true);
    try {
      const updated = await api.products.setLocation(
        session.accountId,
        session.storeId,
        locationDraft.item.productId,
        session.token,
        locationDraft.value
      );
      setResults(current => current.map(item => item.productId === updated.id
        ? { ...item, location: updated.location ?? null }
        : item));
      setAnalogs(current => ({
        ...current,
        items: current.items.map(item => item.productId === updated.id
          ? { ...item, location: updated.location ?? null }
          : item),
      }));
      show(t('storage.locationSaved'), 'success');
      setLocationDraft(null);
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setLocationSaving(false);
    }
  }

  const completeSaleShortcut = useEffectEvent(() => { void completeSale(); });

  // Горячие клавиши те же, что на продуктовой кассе: F2/⌘K — поиск, F4/⌘↵ — оплата.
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

  const nothingFound = q.length > 0 && !searching && results.length === 0;

  return (
    <div className="flex min-h-full flex-col lg:h-full lg:min-h-0 lg:overflow-hidden">

      {/* Статус-бар дня + тариф цены */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 sm:px-6 py-2.5 flex-shrink-0 font-mono text-xs sm:text-sm tracking-wider uppercase text-indigo-300" style={{ background: 'var(--engine-bar, #1e1b4b)' }}>
        <span className="text-indigo-400/60">{t('common.today')}</span>
        <span>{t('analytics.checks')}: <b className="text-white font-semibold tabular-nums">{todayStats?.checks ?? '—'}</b></span>
        <span>{t('analytics.revenue')}: <b className="text-green-400 font-semibold tabular-nums">{todayStats ? money(todayStats.revenue) : '—'}</b></span>
        <span className="hidden sm:inline">{t('sales.profit')}: <b className="text-indigo-300 font-semibold tabular-nums">{todayStats ? money(todayStats.grossProfit) : '—'}</b></span>

        <span className="ml-auto flex items-center gap-1.5 normal-case tracking-normal">
          <span className="text-indigo-400/60 text-[11px]">{t('parts.tier')}</span>
          {(['RETAIL', 'WHOLESALE'] as PriceTier[]).map(tier => (
            <button
              key={tier}
              onClick={() => switchTier(tier)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                priceTier === tier ? 'bg-amber-400 text-indigo-950' : 'bg-white/10 text-indigo-200 hover:bg-white/20'
              }`}
            >
              {tier === 'RETAIL' ? t('parts.tierRetail') : t('parts.tierWholesale')}
            </button>
          ))}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">

        {/* Левая колонка: ввод артикула и результат таблицей */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col border-r border-gray-200 bg-white lg:overflow-hidden">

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
                    setResults([]);
                    setSearching(false);
                  }
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter') { e.preventDefault(); void onSearchEnter(); }
                  if (e.key === 'Escape') { resetSearch(); }
                }}
                placeholder={t('parts.searchPlaceholder')}
                className="w-full pl-12 pr-4 py-3.5 text-lg font-mono tabular-nums border border-gray-300 rounded-xl bg-white focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                autoComplete="off"
                autoFocus
              />
              {query && (
                <button
                  onClick={() => { resetSearch(); searchRef.current?.focus(); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-600 text-lg leading-none"
                  aria-label={t('pos.clear')}
                >×</button>
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1 lg:overflow-auto">
            {!q ? (
              <div className="flex h-full flex-col items-center justify-center py-16 text-center text-sm text-gray-400">
                <div className="mb-3 text-3xl">🔩</div>
                {t('parts.typeToSearch')}
              </div>
            ) : nothingFound ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 py-16 text-sm text-gray-400">
                {t('parts.nothingFound')}
                <Button size="sm" variant="secondary" onClick={() => orderPart()}>{t('parts.order')}</Button>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {searching && (
                  <div className="px-4 sm:px-6 py-2 text-xs font-medium text-indigo-500">{t('parts.searching')}</div>
                )}
                <PartsGroup
                  title={t('parts.exactMatch')}
                  tone="exact"
                  rows={exactMatches.map(row => ({ ...row, matchedNumber: row.matchedNumber }))}
                  priceTier={priceTier}
                  onPick={pickItem}
                  onOrder={orderPart}
                  onSetLocation={openLocationPicker}
                />
                <PartsGroup
                  title={t('parts.analogs')}
                  tone="analog"
                  rows={analogRows}
                  priceTier={priceTier}
                  onPick={pickItem}
                  onOrder={orderPart}
                  onSetLocation={openLocationPicker}
                  showMatchedNumber
                />
                <PartsGroup
                  title={t('parts.textMatches')}
                  tone="text"
                  rows={textMatches.map(row => ({ ...row, matchedNumber: null }))}
                  priceTier={priceTier}
                  onPick={pickItem}
                  onOrder={orderPart}
                  onSetLocation={openLocationPicker}
                />
              </div>
            )}
          </div>
        </div>

        <ReceiptPanel cart={cart} checkout={checkout} />
      </div>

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

      <ReturnModal checkout={checkout} />

      <CreateOrderModal
        open={orderPrefill !== null}
        prefill={orderPrefill}
        onClose={() => setOrderPrefill(null)}
      />

      <Modal
        open={locationDraft !== null}
        onClose={() => { if (!locationSaving) setLocationDraft(null); }}
        title={locationDraft ? `${t('storage.location')}: ${locationDraft.item.name}` : t('storage.location')}
        size="lg"
      >
        {locationDraft && (
          <div className="space-y-4">
            {locationDraft.item.shelf && !locationDraft.item.location && (
              <div className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500">
                {t('storage.legacyHint')}: <b className="font-mono text-gray-800">{locationDraft.item.shelf}</b>
              </div>
            )}
            <RackCellPicker
              racks={racks}
              value={locationDraft.value}
              onChange={value => setLocationDraft(current => current ? { ...current, value } : null)}
            />
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <Button variant="secondary" className="flex-1" disabled={locationSaving} onClick={() => setLocationDraft(null)}>
                {t('common.cancel')}
              </Button>
              <Button
                className="flex-1"
                disabled={locationSaving || racks.length === 0 || (!locationDraft.value && !locationDraft.item.location)}
                onClick={() => void saveLocation()}
              >
                {locationSaving ? t('common.loading') : t('storage.saveLocation')}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

interface PartsGroupProps {
  title: string;
  tone: 'exact' | 'analog' | 'text';
  rows: PartRow[];
  priceTier: PriceTier;
  onPick: (item: InventoryItem) => void;
  onOrder: (item: InventoryItem) => void;
  onSetLocation: (item: InventoryItem) => void;
  showMatchedNumber?: boolean;
}

function PartsGroup({ title, tone, rows, priceTier, onPick, onOrder, onSetLocation, showMatchedNumber }: PartsGroupProps) {
  const { t } = useLang();
  if (rows.length === 0) return null;

  const toneClass = tone === 'exact'
    ? 'bg-emerald-50 text-emerald-700'
    : tone === 'analog'
      ? 'bg-indigo-50 text-indigo-600'
      : 'bg-gray-50 text-gray-500';

  return (
    <section>
      <div className={`px-4 sm:px-6 py-1.5 text-[11px] font-semibold uppercase tracking-wider ${toneClass}`}>
        {title}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-gray-400">
              <th className="px-4 sm:px-6 py-2 font-medium">{t('parts.brand')}</th>
              <th className="px-3 py-2 font-medium">{t('parts.partNumber')}</th>
              <th className="px-3 py-2 font-medium">{t('parts.fitment')}</th>
              <th className="px-3 py-2 font-medium">{t('storage.location')}</th>
              <th className="px-3 py-2 text-right font-medium">{t('parts.stock')}</th>
              <th className="px-3 py-2 text-right font-medium">{t('parts.price')}</th>
              <th className="px-4 sm:px-6 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-dotted divide-gray-200">
            {rows.map(row => {
              const out = row.quantity <= 0;
              const price = priceForTier(row.salePrice, row.wholesalePrice, priceTier);
              const retailFallback = priceTier === 'WHOLESALE' && row.wholesalePrice == null;
              return (
                <tr
                  key={row.productId}
                  onClick={() => { if (!out) onPick(row); }}
                  className={out ? 'bg-gray-50/60' : 'cursor-pointer hover:bg-indigo-50/50'}
                >
                  <td className="px-4 sm:px-6 py-2.5 font-medium text-gray-800">{row.brand ?? '—'}</td>
                  <td className="px-3 py-2.5">
                    <div className="font-mono tabular-nums text-gray-900">{row.partNumber ?? row.barcode ?? '—'}</div>
                    <div className="text-xs text-gray-500 line-clamp-1">{row.name}</div>
                    {showMatchedNumber && row.matchedNumber && (
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-indigo-500">
                        {t('parts.matchedBy')}: {row.matchedNumber}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-gray-500">{row.fitment ?? '—'}</td>
                  <td className="px-3 py-2.5">
                    <div className="space-y-1">
                      {row.location ? (
                        <RackLocationMap location={row.location} />
                      ) : row.shelf ? (
                        <div>
                          <div className="font-mono text-sm font-semibold tabular-nums text-gray-700">{row.shelf}</div>
                          <div className="text-[10px] text-gray-400">{t('storage.legacyLocation')}</div>
                        </div>
                      ) : (
                        <span className="text-xs text-amber-600">{t('storage.locationMissing')}</span>
                      )}
                      <button
                        type="button"
                        onClick={event => { event.stopPropagation(); onSetLocation(row); }}
                        className="text-[10px] font-semibold text-indigo-600 hover:underline"
                      >
                        {row.location ? t('storage.changeLocation') : t('storage.setLocation')}
                      </button>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {out
                      ? <span className="text-red-500">{t('parts.outOfStock')}</span>
                      : <span className={row.quantity <= 5 ? 'text-yellow-600' : 'text-gray-500'}>
                          {qty(row.quantity, row.unit === 'PCS' ? '' : row.unit.toLowerCase())}
                        </span>}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="font-mono tabular-nums font-semibold text-indigo-600">{money(price)}</div>
                    {retailFallback && (
                      <div className="text-[10px] text-gray-400">{t('parts.retailFallback')}</div>
                    )}
                  </td>
                  <td className="px-4 sm:px-6 py-2.5 text-right">
                    {out && (
                      <button
                        type="button"
                        onClick={event => { event.stopPropagation(); onOrder(row); }}
                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-100"
                      >
                        {t('parts.order')}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
