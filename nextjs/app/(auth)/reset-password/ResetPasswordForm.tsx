'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { AuthShell } from '@/components/auth/AuthShell';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useLang } from '@/components/providers/LangProvider';

export function ResetPasswordForm({ token }: { token: string }) {
  const { t } = useLang();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(token ? null : t('auth.invalidResetLink'));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!token) return;
    if (password.length < 8) {
      setError(t('auth.passwordResetMin'));
      return;
    }
    if (password !== confirmation) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api.auth.resetPassword(token, password);
      setDone(true);
    } catch {
      setError(t('auth.invalidResetLink'));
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
        {done ? (
          <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-4 text-sm text-green-800">
            {t('auth.passwordResetDone')}
          </div>
        ) : (
          <>
            <Input
              label={t('auth.newPassword')}
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              autoFocus
              value={password}
              onChange={event => setPassword(event.target.value)}
              placeholder={t('auth.passwordResetMin')}
            />
            <Input
              label={t('auth.confirmPassword')}
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              value={confirmation}
              onChange={event => setConfirmation(event.target.value)}
            />
            {error && <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
            <Button type="submit" className="w-full" disabled={loading || !token}>
              {loading ? t('common.loading') : t('auth.resetPassword')}
            </Button>
          </>
        )}
      </form>
    </AuthShell>
  );
}
