import type { ReactNode } from 'react';
import { ServiceWorker } from '@/components/shop/ServiceWorker';

/** Витрина для покупателя: без сайдбара и без входа в систему. */
export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-gray-100">
      <ServiceWorker />
      {children}
    </div>
  );
}
