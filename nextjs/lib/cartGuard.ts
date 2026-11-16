'use client';

/**
 * Сколько позиций сейчас в корзине кассы. Нужен переключателю магазинов:
 * он спрашивает подтверждение, если переключение оборвёт набранный чек.
 * Намеренно простой модуль, а не контекст — значение читают один раз по клику.
 */
let cartSize = 0;

export function setCartSize(size: number): void {
  cartSize = size;
}

export function getCartSize(): number {
  return cartSize;
}
