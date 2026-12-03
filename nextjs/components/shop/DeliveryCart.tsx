'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLang } from '@/components/providers/LangProvider';
import { api } from '@/lib/api';
import { getBuyerSession } from '@/lib/auth';
import type { Coords } from '@/lib/geo';
import { formatDistance } from '@/lib/geo';
import type { BuyerSession, DeliveryQuote, Fulfillment, PublicProduct } from '@/lib/types';
import { formatPhoneInput, isPhoneComplete, money, qty, soum } from '@/lib/utils';
import { describeError } from '@/lib/shop-errors';
import { orderCapOf } from '@/lib/catalog';
import { MapView } from '@/components/shop/MapView';
import { BuyerAuthDialog } from '@/components/shop/BuyerAuthDialog';

export interface CartLine {
  product: PublicProduct;
  quantity: number;
}

interface Props {
  storeId: string;
  deliveryEnabled: boolean;
  pickupEnabled: boolean;
  /** От какой суммы магазин везёт бесплатно; null — такого порога нет. */
  freeDeliveryFrom: number | null;
  coords: Coords | null;
  lines: CartLine[];
  onChangeQuantity: (productId: string, quantity: number) => void;
  onClear: () => void;
  onClose: () => void;
}

/**
 * Оформление заказа: самовывоз или доставка, суммы разложены на товары,
 * доставку и итог — покупатель видит их до подтверждения, как требует ТЗ.
 * Войти необязательно: без аккаунта хватает имени и телефона.
 */
export function DeliveryCart({
  storeId,
  deliveryEnabled,
  pickupEnabled,
  freeDeliveryFrom,
  coords,
  lines,
  onChangeQuantity,
  onClear,
  onClose,
}: Props) {
  const { t } = useLang();
  const [fulfillment, setFulfillment] = useState<Fulfillment>(
    deliveryEnabled ? 'DELIVERY' : 'PICKUP'
  );
  const [buyer, setBuyer] = useState<BuyerSession | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [contactsOpen, setContactsOpen] = useState(false);
  const [addressPoint, setAddressPoint] = useState<Coords | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<{ orderId: string; total: number } | null>(null);

  const itemsAmount = useMemo(
    () => lines.reduce((sum, line) => sum + line.product.salePrice * line.quantity, 0),
    [lines]
  );

  // вошедшему покупателю имя и телефон заново вводить не нужно
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const session = getBuyerSession();
      setBuyer(session);
      if (session) {
        setName([session.firstName, session.lastName].filter(Boolean).join(' '));
        setPhone(session.phone);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // расчёт берём с сервера: тариф, порог бесплатной доставки и зона живут там
  useEffect(() => {
    if (lines.length === 0) {
      const reset = window.setTimeout(() => setQuote(null), 0);
      return () => window.clearTimeout(reset);
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void api.publicShops.quote(storeId, fulfillment, itemsAmount, addressPoint ?? coords)
        .then(result => { if (!cancelled) setQuote(result); })
        .catch(() => { if (!cancelled) setQuote(null); });
    }, 150);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [storeId, fulfillment, itemsAmount, coords, addressPoint, lines.length]);

  const needsAddress = fulfillment === 'DELIVERY';
  const deliveryFee = quote?.deliveryFee ?? 0;
  const total = quote?.totalAmount ?? itemsAmount;
  const outsideZone = needsAddress && quote != null && !quote.insideZone;
  // сколько не хватает до бесплатной доставки — прямой рычаг на средний чек
  const toFreeDelivery = needsAddress && freeDeliveryFrom != null && deliveryFee > 0
    ? freeDeliveryFrom - itemsAmount
    : 0;

  async function submit() {
    if (!name.trim() || !phone.trim() || (needsAddress && !address.trim())) {
      setContactsOpen(true);
      setError(needsAddress ? t('shop.fillOrderFields') : t('shop.fillPickupFields'));
      return;
    }
    if (!isPhoneComplete(phone)) {
      setContactsOpen(true);
      setError(t('error.phone_invalid'));
      return;
    }
    setSending(true);
    setError(null);
    try {
      const order = await api.publicShops.orderDelivery(
        storeId,
        {
          buyerName: name.trim(),
          buyerPhone: phone.trim(),
          fulfillment,
          address: needsAddress ? address.trim() : null,
          note: note.trim() || null,
          latitude: (addressPoint ?? coords)?.lat ?? null,
          longitude: (addressPoint ?? coords)?.lon ?? null,
          items: lines.map(line => ({ productId: line.product.productId, quantity: line.quantity })),
        },
        buyer?.token
      );
      setPlaced({ orderId: order.orderId, total: order.totalAmount });
      onClear();
    } catch (err) {
      setError(describeError(err, t, 'shop.orderFailed'));
    } finally {
      setSending(false);
    }
  }

  if (placed) {
    return (
      <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center">
        <div className="w-full max-w-md rounded-t-2xl bg-white p-5 sm:rounded-2xl">
          <h2 className="text-lg font-semibold text-gray-900">{t('shop.orderPlaced')}</h2>
          <p className="mt-1 text-sm text-gray-500">
            {fulfillment === 'PICKUP' ? t('shop.pickupPlacedHint') : t('shop.orderPlacedHint')}
          </p>
          <p className="mt-3 text-sm text-gray-500">
            {t('shop.orderNumber')}:{' '}
            <span className="font-mono text-gray-900">{placed.orderId.slice(0, 8).toUpperCase()}</span>
          </p>
          <p className="mt-1 text-sm text-gray-500">
            {t('shop.payOnReceipt')}:{' '}
            <span className="font-mono font-semibold text-gray-900">{soum(placed.total)}</span>
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-5 w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white active:bg-indigo-700"
          >
            {t('shop.close')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center">
      <div className="flex max-h-[92vh] w-full max-w-md flex-col rounded-t-2xl bg-white sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 p-4">
          <h2 className="text-lg font-semibold text-gray-900">{t('shop.cart')}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-gray-500 active:bg-gray-100"
          >
            {t('shop.close')}
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {lines.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-400">{t('shop.cartEmpty')}</p>
          ) : (
            <div className="divide-y divide-gray-100">
              {lines.map(line => (
                <div key={line.product.productId} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-gray-900">{line.product.name}</div>
                    <div className="font-mono text-xs tabular-nums text-gray-500">
                      {money(line.product.salePrice)}
                    </div>
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeQuantity(line.product.productId, line.quantity - 1)}
                      className="h-9 w-9 rounded-lg border border-gray-300 text-lg leading-none text-gray-600 active:bg-gray-100"
                    >
                      −
                    </button>
                    <span className="w-10 text-center font-mono text-sm tabular-nums">
                      {qty(line.quantity)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeQuantity(line.product.productId, line.quantity + 1)}
                      disabled={line.quantity + 1 > orderCapOf(line.product)}
                      className="h-9 w-9 rounded-lg border border-gray-300 text-lg leading-none text-gray-600 active:bg-gray-100 disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {lines.length > 0 && (
            <>
              {/* как получить заказ */}
              <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-gray-200 p-1">
                <button
                  type="button"
                  disabled={!pickupEnabled}
                  onClick={() => setFulfillment('PICKUP')}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors disabled:opacity-40 ${
                    fulfillment === 'PICKUP' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
                  }`}
                >
                  {t('shop.pickup')}
                </button>
                <button
                  type="button"
                  disabled={!deliveryEnabled}
                  onClick={() => setFulfillment('DELIVERY')}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors disabled:opacity-40 ${
                    fulfillment === 'DELIVERY' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600'
                  }`}
                >
                  {t('shop.delivery')}
                </button>
              </div>

              {!buyer && (
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="mt-3 w-full rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-medium text-indigo-700"
                >
                  {t('buyer.signInToOrder')}
                </button>
              )}

              {/* контакты свёрнуты в строку: у вошедшего они уже есть, заполнять нечего */}
              {name.trim() && phone.trim() && !contactsOpen ? (
                <button
                  type="button"
                  onClick={() => setContactsOpen(true)}
                  className="mt-3 flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 text-left"
                >
                  <span className="min-w-0 truncate text-sm text-gray-800">
                    {name} · {phone}
                  </span>
                  <span className="shrink-0 text-sm font-medium text-indigo-600">
                    {t('common.edit')}
                  </span>
                </button>
              ) : (
                <div className="mt-3 space-y-2">
                  <input
                    value={name}
                    onChange={event => setName(event.target.value)}
                    placeholder={t('shop.buyerName')}
                    className="min-h-12 w-full rounded-xl border border-gray-300 px-4 text-base focus:border-indigo-500 focus:outline-none"
                  />
                  <input
                    value={phone}
                    onChange={event => setPhone(formatPhoneInput(event.target.value))}
                    onFocus={() => { if (!phone) setPhone('+998 '); }}
                    inputMode="tel"
                    placeholder="+998 90 123 45 67"
                    className="min-h-12 w-full rounded-xl border border-gray-300 px-4 text-base focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}

              {needsAddress && (
                <div className="mt-2 space-y-2">
                  <input
                    value={address}
                    onChange={event => setAddress(event.target.value)}
                    placeholder={t('shop.buyerAddress')}
                    className="min-h-12 w-full rounded-xl border border-gray-300 px-4 text-base focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setMapOpen(value => !value)}
                    className="min-h-10 w-full rounded-xl border border-gray-300 px-4 text-sm font-medium text-gray-700"
                  >
                    {addressPoint ? t('shop.addressPointSet') : t('shop.addressOnMap')}
                  </button>
                  {mapOpen && (
                    <MapView
                      className="h-48 w-full"
                      center={addressPoint ?? coords}
                      me={coords}
                      picked={addressPoint}
                      zoom={15}
                      onPick={point => setAddressPoint(point)}
                    />
                  )}
                </div>
              )}

              <input
                value={note}
                onChange={event => setNote(event.target.value)}
                placeholder={t('shop.orderNote')}
                className="mt-2 min-h-12 w-full rounded-xl border border-gray-300 px-4 text-base focus:border-indigo-500 focus:outline-none"
              />

              {toFreeDelivery > 0 && (
                <p className="mt-3 rounded-xl bg-indigo-50 px-3 py-2 text-xs text-indigo-700">
                  {t('shop.addMoreForFree')} {money(toFreeDelivery)} — {t('shop.deliveryFree').toLowerCase()}
                </p>
              )}

              {outsideZone && (
                <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700">
                  {t('shop.outsideZone')}
                  {quote?.distanceKm != null && quote.radiusKm != null
                    ? ` (${formatDistance(quote.distanceKm)} / ${quote.radiusKm} km)`
                    : ''}
                </p>
              )}
            </>
          )}

          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        </div>

        {lines.length > 0 && (
          <div className="border-t border-gray-100 p-4">
            {/* три строки расчёта: товары, доставка, итог */}
            <div className="mb-3 space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">{t('shop.itemsAmount')}</span>
                <span className="font-mono tabular-nums text-gray-700">{money(itemsAmount)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">{t('shop.deliveryFee')}</span>
                <span className="font-mono tabular-nums text-gray-700">
                  {fulfillment === 'PICKUP' || deliveryFee === 0 ? money(0) : money(deliveryFee)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-gray-100 pt-1.5">
                <span className="text-sm font-medium text-gray-700">{t('shop.total')}</span>
                <span className="font-mono text-lg font-semibold tabular-nums text-gray-900">
                  {soum(total)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void submit()}
              disabled={sending || outsideZone}
              className="w-full rounded-xl bg-indigo-600 px-4 py-3.5 text-base font-semibold text-white active:bg-indigo-700 disabled:opacity-50"
            >
              {sending ? t('common.loading') : t('shop.orderSend')}
            </button>
            <p className="mt-2 text-center text-xs text-gray-400">
              {fulfillment === 'PICKUP' ? t('shop.payAtShop') : t('shop.payOnDelivery')}
            </p>
          </div>
        )}
      </div>

      {authOpen && (
        <BuyerAuthDialog
          onDone={session => {
            setBuyer(session);
            setName([session.firstName, session.lastName].filter(Boolean).join(' '));
            setPhone(session.phone);
            setAuthOpen(false);
          }}
          onClose={() => setAuthOpen(false)}
        />
      )}
    </div>
  );
}
