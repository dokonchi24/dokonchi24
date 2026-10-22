'use client';

import { useOptionalSession } from '@/components/providers/AuthProvider';
import { engineProfile, type EngineProfile } from '@/lib/engines';

/** Профиль движка текущего магазина — единственный источник различий между движками. */
export function useEngine(): EngineProfile {
  return engineProfile(useOptionalSession()?.storeEngine);
}
