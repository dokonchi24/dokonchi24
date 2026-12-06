'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLang } from '@/components/providers/LangProvider';
import { api } from '@/lib/api';
import { clearBuyerSession, getBuyerSession, saveBuyerSession } from '@/lib/auth';
import type { BuyerSession } from '@/lib/types';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { BuyerAuthDialog } from '@/components/shop/BuyerAuthDialog';
import { BuyerCodeCard } from '@/components/shop/BuyerCodeCard';

/** Профиль покупателя. Вход для владельцев магазинов живёт здесь, а не в шапке витрины. */
export default function ProfilePage() {
  const { t } = useLang();
  const [buyer, setBuyer] = useState<BuyerSession | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setBuyer(getBuyerSession()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  // У сессий, сохранённых до появления кода, его нет: сервер выдаёт код при
  // первом обращении к профилю, и дальше он живёт в сессии.
  useEffect(() => {
    if (!buyer || buyer.code) return;
    let alive = true;
    const timer = window.setTimeout(() => {
      void api.buyer.me(buyer.token)
        .then(profile => {
          if (!alive || !profile.code) return;
          const session = { ...buyer, code: profile.code };
          saveBuyerSession(session);
          setBuyer(session);
        })
        .catch(() => {
          // профиль не доехал — код покажем в следующий раз
        });
    }, 0);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [buyer]);

  return (
    <div className="mx-auto max-w-2xl px-4">
      <h1 className="py-4 text-xl font-semibold text-gray-900">{t('tab.profile')}</h1>

      {buyer ? (
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <div className="text-lg font-medium text-gray-900">
            {[buyer.firstName, buyer.lastName].filter(Boolean).join(' ')}
          </div>
          <div className="mt-0.5 font-mono text-sm tabular-nums text-gray-500">{buyer.phone}</div>
          <Link
            href="/my-orders"
            className="mt-3 inline-block text-sm font-medium text-indigo-600"
          >
            {t('buyer.myOrders')} →
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white px-5 py-8 text-center">
          <p className="text-sm text-gray-500">{t('buyer.signInHint')}</p>
          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="mt-4 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white active:bg-indigo-700"
          >
            {t('buyer.signIn')}
          </button>
        </div>
      )}

      {buyer?.code && (
        <div className="mt-4">
          <BuyerCodeCard code={buyer.code} />
        </div>
      )}

      <div className="mt-4 rounded-xl border border-gray-200 bg-white p-4">
        <div className="mb-2 text-sm font-medium text-gray-700">{t('profile.language')}</div>
        <LanguageSwitcher />
      </div>

      <div className="mt-4 rounded-xl border border-gray-200 bg-white p-4">
        <div className="text-sm font-medium text-gray-700">{t('profile.haveShop')}</div>
        <p className="mt-0.5 text-sm text-gray-500">{t('profile.haveShopHint')}</p>
        <Link
          href="/login"
          className="mt-3 inline-block rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 active:bg-gray-50"
        >
          {t('shop.cabinet')}
        </Link>
      </div>

      {buyer && (
        <button
          type="button"
          onClick={() => { clearBuyerSession(); setBuyer(null); }}
          className="mt-4 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-500"
        >
          {t('buyer.signOut')}
        </button>
      )}

      {authOpen && (
        <BuyerAuthDialog
          onDone={session => { setBuyer(session); setAuthOpen(false); }}
          onClose={() => setAuthOpen(false)}
        />
      )}
    </div>
  );
}
