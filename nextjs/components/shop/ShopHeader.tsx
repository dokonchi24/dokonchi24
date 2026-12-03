'use client';

import { useLang } from '@/components/providers/LangProvider';

/** Шапка витрины: имя продукта и город. «Кабинет» отсюда убран — он для владельцев, а не покупателей. */
export function ShopHeader({ city, onCityClick }: { city: string; onCityClick?: () => void }) {
  const { t } = useLang();
  return (
    <header className="flex items-center justify-between gap-3 py-4">
      <span className="text-xl font-semibold tracking-tight text-gray-900">Do&apos;konchi</span>
      <button
        type="button"
        onClick={onCityClick}
        className="flex items-center gap-1 text-sm font-medium text-gray-600 active:text-indigo-600"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
        {city || t('shop.cityUnknown')}
      </button>
    </header>
  );
}
