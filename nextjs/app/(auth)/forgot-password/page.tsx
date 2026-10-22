'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { AuthShell } from '@/components/auth/AuthShell';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useLang } from '@/components/providers/LangProvider';

export default function ForgotPasswordPage() {
  const { lang, t } = useLang();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await api.auth.forgotPassword(email.trim(), lang);
      setSent(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Do'konchi 24"
      subtitle={t('auth.recoverySubtitle')}
      footer={(
        <p className="mt-4 text-center text-sm">
          <Link href="/login" className="font-medium text-indigo-600 hover:underline">{t('auth.backToLogin')}</Link>
        </p>
      )}
    >
      <form onSubmit={submit} className="space-y-5 rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
        {sent ? (
          <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-4 text-sm text-green-800">
            {t('auth.recoverySent')}
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-600">{t('auth.recoveryHint')}</p>
            <Input
              label={t('auth.email')}
              type="email"
              autoComplete="email"
              autoFocus
              required
              value={email}
              onChange={event => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
            {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t('common.loading') : t('auth.sendRecovery')}
            </Button>
          </>
        )}
      </form>
    </AuthShell>
  );
}
