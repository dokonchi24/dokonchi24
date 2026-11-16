'use client';

import { useEffect, useState } from 'react';
import { setCartSize } from '@/lib/cartGuard';
import type { CartItem, InventoryItem, PriceTier } from '@/lib/types';

/** Товар, для которого открыт модал ввода веса/количества. */
export interface WeightDraft {
  item: InventoryItem;
  input: string;
}

/**
 * Состояние корзины кассы: позиции, количество, вес, скидка и итоги.
 * Вынесено из app/(dashboard)/pos/page.tsx без изменений логики.
 */
export function usePosCart() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState(0);
  const [weightModal, setWeightModal] = useState<WeightDraft | null>(null);
  // Текст полей количества/скидки на время редактирования — иначе «0» + «13» даёт «013»
  const [qtyDraft, setQtyDraft] = useState<{ id: string; text: string } | null>(null);
  const [discountDraft, setDiscountDraft] = useState<string | null>(null);

  /**
   * priceTier передаёт только движок AUTO_PARTS: тогда позиция запоминает обе цены товара
   * и пересчитывается при смене тарифа. Без него позиция ведёт себя как раньше.
   */
  function addToCart(item: InventoryItem, amount: number, priceTier?: PriceTier) {
    setCart(prev => {
      const existing = prev.find(c => c.productId === item.productId);
      if (existing) {
        return prev.map(c =>
          c.productId === item.productId ? { ...c, quantity: c.quantity + amount } : c
        );
      }
      const line: CartItem = {
        productId: item.productId,
        barcode: item.barcode ?? '',
        name: item.name,
        salePrice: item.salePrice,
        quantity: amount,
      };
      if (!priceTier) return [...prev, line];
      return [...prev, {
        ...line,
        salePrice: priceForTier(item.salePrice, item.wholesalePrice, priceTier),
        priceTier,
        retailPrice: item.salePrice,
        wholesalePrice: item.wholesalePrice ?? null,
      }];
    });
  }

  /** Пересчёт корзины при смене тарифа. Позиции без запомненных цен не трогаем. */
  function applyPriceTier(priceTier: PriceTier) {
    setCart(prev => prev.map(c => c.retailPrice === undefined ? c : {
      ...c,
      priceTier,
      salePrice: priceForTier(c.retailPrice, c.wholesalePrice, priceTier),
    }));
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

  /** Сброс корзины: и кнопка «очистить», и завершение продажи делали ровно это. */
  function clear() {
    setCart([]);
    setDiscount(0);
  }

  // Переключатель магазинов должен знать, что чек не пустой
  useEffect(() => {
    setCartSize(cart.length);
    return () => setCartSize(0);
  }, [cart.length]);

  const subtotal = cart.reduce((s, c) => s + c.salePrice * c.quantity, 0);
  const total = Math.max(0, subtotal - discount);

  return {
    cart,
    discount,
    setDiscount,
    weightModal,
    setWeightModal,
    qtyDraft,
    setQtyDraft,
    discountDraft,
    setDiscountDraft,
    addToCart,
    applyPriceTier,
    updateQty,
    stepQty,
    finalizeQty,
    removeItem,
    clear,
    subtotal,
    total,
  };
}

export type PosCart = ReturnType<typeof usePosCart>;

/** Опт-цена применяется только по тарифу WHOLESALE и только если она заполнена. */
export function priceForTier(
  retailPrice: number,
  wholesalePrice: number | null | undefined,
  priceTier: PriceTier
): number {
  return priceTier === 'WHOLESALE' && wholesalePrice != null ? wholesalePrice : retailPrice;
}
