'use client';

import { useLang } from '@/components/providers/LangProvider';
import { engineProfile } from '@/lib/engines';
import type { StoreEngine } from '@/lib/types';

/** Открыт или закрыт. null — часы работы не заданы, тогда молчим. */
export function OpenBadge({ openNow }: { openNow: boolean | null }) {
  const { t } = useLang();
  if (openNow === null || openNow === undefined) return null;
  return (
    <span
      className={`flex-shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium ${
        openNow ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'
      }`}
    >
      {openNow ? t('shop.open') : t('shop.closed')}
    </span>
  );
}

/** Тип магазина цветом движка — продукты и запчасти различаются с одного взгляда. */
export function StoreTypeBadge({ engine }: { engine: StoreEngine }) {
  const { t } = useLang();
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-white"
      style={{ background: engineProfile(engine).accent }}
    >
      {t(`engine.${engine}` as const)}
    </span>
  );
}
