import type { MetadataRoute } from 'next';
import { SITE_NAME } from '@/lib/site';

/** Приложение ставится на телефон с экрана: иконка, свой запуск, без адресной строки. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: 'Do\'konchi',
    description: 'Do\'konlar, mahsulotlar va qoldiqlar',
    start_url: '/shops',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f1f5f9',
    theme_color: '#1e1b4b',
    lang: 'uz',
    icons: [
      { src: '/logo-mark.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon.png', sizes: '256x256', type: 'image/png', purpose: 'any' },
    ],
  };
}
