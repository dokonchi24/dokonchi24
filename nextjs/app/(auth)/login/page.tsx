'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { Session } from '@/lib/types';
import { applyPreferredStore, savePlatformSession } from '@/lib/auth';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { AuthShell } from '@/components/auth/AuthShell';
import { useLang } from '@/components/providers/LangProvider';

export default function LoginPage() {
  const { login } = useAuth();
  const { show } = useNotice();
  const { t } = useLang();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !password) {
      show(t('auth.enterCredentials'), 'warning');
      return;
    }
    setLoading(true);
    try {
      const auth = await api.auth.login({ email: email.trim(), password });

      if (auth.platformAdmin) {
        savePlatformSession({ token: auth.token, userId: auth.userId, email: auth.email, name: auth.name });
        router.push('/platform');
        return;
      }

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
      login(await applyPreferredStore(session));
    } catch (err) {
      show((err as Error).message || t('common.error'), 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Do'konchi 24"
      subtitle={t('auth.loginSubtitle')}
      footer={
        <p className="text-center text-sm text-gray-500 mt-4">
          {t('auth.noAccount')}{' '}
          <Link href="/register" className="text-indigo-600 hover:underline font-medium">
            {t('auth.register')}
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 space-y-5">
          <Input
            label={t('auth.email')}
            type="email"
            autoFocus
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          <Input
            label={t('auth.password')}
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          <div className="-mt-2 text-right">
            <Link href="/forgot-password" className="text-sm font-medium text-indigo-600 hover:underline">
              {t('auth.forgotPassword')}
            </Link>
          </div>
          <Button type="submit" disabled={loading} className="w-full" size="lg">
            {loading ? t('auth.loggingIn') : `${t('auth.login')} →`}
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
