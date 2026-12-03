import type { ReactNode } from 'react';
import { ServiceWorker } from '@/components/shop/ServiceWorker';
import { ShopTabBar } from '@/components/shop/ShopTabBar';

/** Витрина для покупателя: без сайдбара, без входа в систему, с нижней навигацией. */
export default function ShopLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-gray-100">
      <ServiceWorker />
      {/* отступ под таб-бар, иначе он закрывает последнюю карточку списка */}
      <div className="pb-20">{children}</div>
      <ShopTabBar />
    </div>
  );
}
