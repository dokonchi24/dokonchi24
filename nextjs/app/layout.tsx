import type { Metadata } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { LangProvider } from '@/components/providers/LangProvider';
import { NoticeProvider } from '@/components/layout/Notice';
import { GoogleProvider } from '@/components/providers/GoogleProvider';
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/lib/site';

// Шрифты движка AUTO_PARTS. preload: false — продуктовому магазину они не нужны,
// файлы тянутся только там, где на переменную реально ссылается font-family.
const partsSans = IBM_Plex_Sans({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  preload: false,
  variable: '--font-parts-sans',
});

const partsMono = IBM_Plex_Mono({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600'],
  display: 'swap',
  preload: false,
  variable: '--font-parts-mono',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: 'business',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz">
      <body className={`${partsSans.variable} ${partsMono.variable} bg-gray-50 antialiased`}>
        <GoogleProvider>
          <LangProvider>
            <AuthProvider>
              <NoticeProvider>
                {children}
              </NoticeProvider>
            </AuthProvider>
          </LangProvider>
        </GoogleProvider>
      </body>
    </html>
  );
}
