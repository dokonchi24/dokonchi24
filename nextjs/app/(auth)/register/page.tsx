'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/providers/AuthProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { Session, StoreEngine } from '@/lib/types';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { AuthShell } from '@/components/auth/AuthShell';
import { useLang } from '@/components/providers/LangProvider';

// SMS/OTP flow закомментирован — раскомментировать когда Eskiz аккаунт будет одобрен (юр. лицо)
// type Step = 'phone' | 'otp' | 'details';

export default function RegisterPage() {
  const { login } = useAuth();
  const { show } = useNotice();
  const { t } = useLang();

  const [form, setForm] = useState({
    email: '',
    password: '',
    ownerName: '',
    accountName: '',
    storeName: '',
  });
  const [engine, setEngine] = useState<StoreEngine>('GROCERY');
  const [loading, setLoading] = useState(false);

  function set(key: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm(f => ({ ...f, [key]: e.target.value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.email || !form.password || !form.ownerName || !form.accountName || !form.storeName) {
      show(t('auth.fillAllFields'), 'warning');
      return;
    }
    if (form.password.length < 6) {
      show(t('auth.passwordMin'), 'warning');
      return;
    }
    setLoading(true);
    try {
      const auth = await api.auth.registerAccount({
        email: form.email.trim(),
        ownerName: form.ownerName.trim(),
        accountName: form.accountName.trim(),
        storeName: form.storeName.trim(),
        timezone: 'Asia/Tashkent',
        storeEngine: engine,
        password: form.password,
      });
      const session: Session = {
        token: auth.token,
        userId: auth.userId,
        accountId: auth.accountId!,
        accountName: auth.accountName!,
        storeId: auth.storeId ?? '',
        storeName: auth.storeName ?? '',
        storeEngine: auth.storeEngine ?? 'GROCERY',
        role: auth.role!,
        email: auth.email,
        name: auth.name,
        plan: auth.plan ?? 'FREE',
        paidUntil: auth.paidUntil,
        storeLocked: auth.storeLocked,
      };
      login(session);
    } catch (err) {
      show((err as Error).message || t('common.error'), 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Do'konchi 24"
      subtitle={t('auth.registerSubtitle')}
      footer={
        <p className="text-center text-sm text-gray-500 mt-4">
          {t('auth.hasAccount')}{' '}
          <Link href="/login" className="text-indigo-600 hover:underline font-medium">
            {t('auth.login')}
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 space-y-4">
          <Input
            label={t('auth.email')}
            type="email"
            autoFocus
            value={form.email}
            onChange={set('email')}
            placeholder="you@example.com"
          />
          <Input
            label={t('auth.password')}
            type="password"
            value={form.password}
            onChange={set('password')}
            placeholder={t('auth.passwordMinPlaceholder')}
          />
          <Input
            label={t('auth.fullName')}
            value={form.ownerName}
            onChange={set('ownerName')}
            placeholder="Alisher Umarov"
          />
          <hr className="border-gray-100" />
          <Input
            label={t('auth.companyName')}
            value={form.accountName}
            onChange={set('accountName')}
            placeholder="Acme"
          />
          <Input
            label={t('auth.storeName')}
            value={form.storeName}
            onChange={set('storeName')}
            placeholder="Main store"
          />
          <div>
            <div className="text-sm font-medium text-gray-700 mb-1.5">{t('auth.storeType')}</div>
            <div className="grid grid-cols-2 gap-1.5">
              {([
                { v: 'GROCERY' as StoreEngine, label: t('auth.grocery'), ready: true },
                { v: 'AUTO_PARTS' as StoreEngine, label: t('auth.autoParts'), ready: true },
                { v: 'COFFEE' as StoreEngine, label: t('auth.coffeeShop'), ready: false },
                { v: 'BOOKS' as StoreEngine, label: t('auth.bookStore'), ready: false },
              ]).map(option => (
                <button
                  key={option.v}
                  type="button"
                  disabled={!option.ready}
                  onClick={() => setEngine(option.v)}
                  className={`px-3 py-2 rounded-xl border text-sm font-medium transition-colors text-left
                    ${!option.ready
                      ? 'border-dashed border-gray-200 text-gray-300 cursor-not-allowed'
                      : engine === option.v
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                        : 'border-gray-200 text-gray-600 hover:border-indigo-300'
                    }`}
                >
                  {option.label}
                  {!option.ready && <span className="block text-[10px] font-mono uppercase tracking-wider text-gray-300">{t('auth.soon')}</span>}
                </button>
              ))}
            </div>
          </div>
          <Button type="submit" disabled={loading} className="w-full" size="lg">
            {loading ? t('auth.creating') : `${t('auth.createAccount')} →`}
          </Button>

          <div className="relative my-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-xs text-gray-400 bg-white px-2 w-fit mx-auto">
              {t('auth.fasterOr')}
            </div>
          </div>

          <GoogleButton />
      </form>
    </AuthShell>
  );
}
