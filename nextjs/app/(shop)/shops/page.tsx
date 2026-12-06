'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { cacheShops, getCachedShops, getPinnedStoreId } from '@/lib/shop-prefs';
import type { PublicStoreHit } from '@/lib/types';
import { MultiStoreHome } from '@/components/shop/MultiStoreHome';
import { StoreFront } from '@/components/shop/StoreFront';
import { ShopCardSkeleton } from '@/components/shop/Skeleton';

/**
 * Порог, с которого главной становится карта со списком магазинов. Пока
 * публичных магазинов меньше, карта Узбекистана с одной меткой выглядит пустой
 * и подрывает доверие: человек должен сразу попадать в витрину магазина.
 * Карта, выбор города, фильтр по движку, «популярное рядом» и корзина «где
 * купить весь список» никуда не делись — они ждут в MultiStoreHome и вернутся
 * сами, когда магазинов станет больше.
 */
const MAP_HOME_FROM = 5;

export default function ShopsHomePage() {
  const [shops, setShops] = useState<PublicStoreHit[] | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPinnedId(getPinnedStoreId());
      // кэш даёт первый кадр сразу, сеть приносит правду следом
      const cached = getCachedShops();
      if (cached) setShops(cached);
      void api.publicShops.stores(null)
        .then(list => { setShops(list); cacheShops(list); })
        .catch(() => setShops(current => current ?? []));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (shops === null) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-4">
        <ShopCardSkeleton />
      </div>
    );
  }

  if (shops.length > 0 && shops.length < MAP_HOME_FROM) {
    // из нескольких магазинов открываем тот, где человек уже был
    const chosen = shops.find(hit => hit.store.id === pinnedId) ?? shops[0];
    return <StoreFront storeId={chosen.store.id} asHome />;
  }

  return <MultiStoreHome initialShops={shops} />;
}
