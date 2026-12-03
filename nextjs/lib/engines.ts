import type { Lang, TranslationKey } from '@/lib/i18n';
import type { StoreEngine } from '@/lib/types';

export type Density = 'comfortable' | 'compact';

/** Переопределения слов: ключ общего словаря → термин движка. */
export type EngineTerms = Partial<Record<Lang, Partial<Record<TranslationKey, string>>>>;

export interface EngineProfile {
  code: StoreEngine;
  /** Подпись движка в шапке. null — бейджа нет (продуктовый магазин выглядит как раньше). */
  label: Record<Lang, string> | null;
  icon: string | null;
  /** Цвет бейджа. Сам акцент интерфейса задают CSS-переменные в globals.css по data-engine. */
  accent: string;
  /** Состав и порядок пунктов сайдбара. */
  nav: readonly string[];
  terms: EngineTerms;
  density: Density;
  features: {
    /** Быстрые плитки на кассе и звёздочка в каталоге. */
    quickAccess: boolean;
    /** Весовые товары: тип WEIGHT и модалка ввода веса. */
    weightProducts: boolean;
  };
}

/** Продуктовый магазин — описан ровно текущим поведением. */
const GROCERY: EngineProfile = {
  code: 'GROCERY',
  label: null,
  icon: null,
  accent: '#4f46e5',
  nav: [
    '/pos', '/products', '/sales', '/delivery', '/customers', '/expenses',
    '/analytics', '/growth', '/purchase', '/assistant', '/settings', '/billing',
  ],
  terms: {},
  density: 'comfortable',
  features: { quickAccess: true, weightProducts: true },
};

const AUTO_PARTS: EngineProfile = {
  code: 'AUTO_PARTS',
  label: { uz: 'Avto-ehtiyot qismlar', ru: 'Автозапчасти', en: 'Auto parts' },
  icon: '🔩',
  accent: '#116883',
  nav: [
    '/pos', '/products', '/sales', '/orders', '/delivery', '/customers', '/expenses',
    '/analytics', '/growth', '/purchase', '/assistant', '/settings', '/billing',
  ],
  terms: {
    uz: {
      'nav.products': 'Detallar katalogi',
      'products.title': 'Detallar katalogi',
      'products.add': "Detal qo'shish",
      'products.barcode': 'Artikul',
      'products.search': 'Artikul, brend yoki nomi...',
      'products.stock': 'Mavjudligi',
      'common.stock': 'Mavjudligi',
      'pos.barcode': 'Artikul, shtrixkod yoki nomi',
      'nav.customers': 'Mijozlar va STO',
      'common.noData': "Bu artikul bo'yicha hech narsa topilmadi",
      'pos.notFound': "Bu artikul bo'yicha hech narsa topilmadi",
      'storage.rack': 'Stellaj',
      'storage.level': 'Tokcha',
      'storage.cell': 'Katak',
    },
    ru: {
      'nav.products': 'Каталог деталей',
      'products.title': 'Каталог деталей',
      'products.add': 'Добавить деталь',
      'products.barcode': 'Артикул',
      'products.search': 'Артикул, бренд или название...',
      'products.stock': 'Наличие',
      'common.stock': 'Наличие',
      'pos.barcode': 'Артикул, штрихкод или название',
      'nav.customers': 'Клиенты и СТО',
      'common.noData': 'По этому артикулу ничего не найдено',
      'pos.notFound': 'По этому артикулу ничего не найдено',
      'storage.rack': 'Стеллаж',
      'storage.level': 'Полка',
      'storage.cell': 'Ячейка',
    },
    en: {
      'nav.products': 'Parts catalog',
      'products.title': 'Parts catalog',
      'products.add': 'Add a part',
      'products.barcode': 'Part number',
      'products.search': 'Part number, brand or name...',
      'products.stock': 'In stock',
      'common.stock': 'In stock',
      'pos.barcode': 'Part number, barcode or name',
      'nav.customers': 'Customers and trade',
      'common.noData': 'Nothing found for this part number',
      'pos.notFound': 'Nothing found for this part number',
      'storage.rack': 'Rack',
      'storage.level': 'Shelf',
      'storage.cell': 'Cell',
    },
  },
  density: 'compact',
  features: { quickAccess: false, weightProducts: false },
};

/** COFFEE и BOOKS пока наследуют продуктовый профиль. */
const PROFILES: Record<StoreEngine, EngineProfile> = {
  GROCERY,
  AUTO_PARTS,
  COFFEE: { ...GROCERY, code: 'COFFEE' },
  BOOKS: { ...GROCERY, code: 'BOOKS' },
};

export function engineProfile(code: StoreEngine | null | undefined): EngineProfile {
  return (code && PROFILES[code]) || GROCERY;
}
