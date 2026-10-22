'use client';

import { useAuth } from '@/components/providers/AuthProvider';
import { AutoPartsPos } from '@/components/pos/engines/AutoPartsPos';
import { GroceryPos } from '@/components/pos/engines/GroceryPos';

/**
 * Касса. Экран выбирается по движку магазина;
 * COFFEE и BOOKS пока работают на продуктовом сценарии.
 */
export default function PosPage() {
  const { session } = useAuth();

  switch (session?.storeEngine) {
    case 'AUTO_PARTS':
      return <AutoPartsPos />;
    default:
      return <GroceryPos />;
  }
}
