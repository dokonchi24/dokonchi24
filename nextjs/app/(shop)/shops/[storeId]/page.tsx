'use client';

import { useParams } from 'next/navigation';
import { StoreFront } from '@/components/shop/StoreFront';

/**
 * Страница магазина. Вся витрина живёт в StoreFront: тот же экран служит
 * главной, пока публичных магазинов мало.
 */
export default function ShopPage() {
  const params = useParams<{ storeId: string }>();
  return <StoreFront storeId={params.storeId} />;
}
