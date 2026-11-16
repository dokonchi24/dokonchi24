'use client';

import { useEffect } from 'react';

/** Регистрация service worker — без него Android не предложит установить приложение. */
export function ServiceWorker() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const timer = window.setTimeout(() => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // не критично: витрина работает и без установки
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return null;
}
