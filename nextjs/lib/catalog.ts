import type { PublicProduct, StockLevel } from './types';

/** Сколько штук максимум кладём в корзину, когда потолок с сервера не пришёл. */
const DEFAULT_ORDER_CAP = 20;

/**
 * Уровень наличия товара. Старая сборка бэкенда отдаёт только `quantity` и `inStock`,
 * без `stockLevel` — без этого запаса весь каталог читался бы как «нет в наличии».
 */
export function stockLevelOf(product: PublicProduct): StockLevel {
  if (product.stockLevel) return product.stockLevel;
  const legacyQuantity = (product as { quantity?: number }).quantity;
  if (!product.inStock || legacyQuantity === 0) return 'OUT';
  return legacyQuantity != null && legacyQuantity <= 5 ? 'LOW' : 'IN_STOCK';
}

/** Потолок счётчика: сервер присылает его сам, у старой сборки берём из остатка. */
export function orderCapOf(product: PublicProduct): number {
  if (product.maxOrderQuantity != null) return product.maxOrderQuantity;
  const legacyQuantity = (product as { quantity?: number }).quantity;
  return legacyQuantity != null ? Math.min(legacyQuantity, DEFAULT_ORDER_CAP) : DEFAULT_ORDER_CAP;
}
