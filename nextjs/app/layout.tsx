import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { LangProvider } from '@/components/providers/LangProvider';
import { NoticeProvider } from '@/components/layout/Notice';
import { GoogleProvider } from '@/components/providers/GoogleProvider';
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from '@/lib/site';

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
      <body className="bg-gray-50 antialiased">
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
