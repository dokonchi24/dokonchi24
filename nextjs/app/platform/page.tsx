'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { getPlatformSession, clearPlatformSession } from '@/lib/auth';
import type { PlatformAccount, PlatformSession } from '@/lib/types';
import { formatDateOnly } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { useLang } from '@/components/providers/LangProvider';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';

export default function PlatformPage() {
  const router = useRouter();
  const { lang, t } = useLang();
  const copy = {
    uz: { title: 'Platforma — akkauntlar', empty: "Akkauntlar yo'q", company: 'Kompaniya', owner: 'Egasi', branches: 'Filiallar', employees: 'Xodimlar', created: 'Yaratilgan' },
    ru: { title: 'Платформа — аккаунты', empty: 'Аккаунтов нет', company: 'Компания', owner: 'Владелец', branches: 'Филиалы', employees: 'Сотрудники', created: 'Создан' },
    en: { title: 'Platform — accounts', empty: 'No accounts', company: 'Company', owner: 'Owner', branches: 'Locations', employees: 'Employees', created: 'Created' },
  }[lang];
  const [session, setSession] = useState<PlatformSession | null>(null);
  const [accounts, setAccounts] = useState<PlatformAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.platform.listAccounts(token);
      setAccounts(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const s = getPlatformSession();
      if (!s) {
        router.push('/login');
        return;
      }
      setSession(s);
      void load(s.token);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [router, load]);

  function logout() {
    clearPlatformSession();
    router.push('/login');
  }

  async function changePlan(accountId: string, plan: 'FREE' | 'PRO') {
    if (!session) return;
    setSavingId(accountId);
    try {
      const updated = await api.platform.updatePlan(accountId, session.token, plan);
      setAccounts(prev => prev.map(a => (a.id === accountId ? updated : a)));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingId(null);
    }
  }

  if (!session) return null;

  return (
    <div className="min-h-screen bg-gray-50 p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">{copy.title}</h1>
          <p className="text-sm text-gray-500">{session.name} · {session.email}</p>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <Button variant="secondary" size="sm" onClick={logout}>{t('auth.logout')}</Button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 text-red-600 text-sm px-4 py-3">
          {error}
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-400">{t('common.loading')}</div>
        ) : accounts.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-400">{copy.empty}</div>
        ) : (
          <table className="w-full text-sm min-w-[820px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr className="text-left text-xs text-gray-500 uppercase tracking-widest">
                <th className="px-6 py-3 font-medium">{copy.company}</th>
                <th className="px-6 py-3 font-medium">{copy.owner}</th>
                <th className="px-6 py-3 font-medium text-right">{copy.branches}</th>
                <th className="px-6 py-3 font-medium text-right">{copy.employees}</th>
                <th className="px-6 py-3 font-medium">{t('common.status')}</th>
                <th className="px-6 py-3 font-medium">{t('billing.title')}</th>
                <th className="px-6 py-3 font-medium">{copy.created}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {accounts.map(acc => (
                <tr key={acc.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900">{acc.name}</td>
                  <td className="px-6 py-4 text-gray-600">
                    <div>{acc.ownerName ?? '—'}</div>
                    <div className="text-xs text-gray-400">{acc.ownerEmail ?? ''}</div>
                  </td>
                  <td className="px-6 py-4 text-right text-gray-600">{acc.storeCount}</td>
                  <td className="px-6 py-4 text-right text-gray-600">{acc.memberCount}</td>
                  <td className="px-6 py-4">
                    <Badge variant={acc.status === 'ACTIVE' ? 'success' : 'danger'}>{acc.status}</Badge>
                  </td>
                  <td className="px-6 py-4">
                    <Select
                      value={acc.plan}
                      onChange={e => changePlan(acc.id, e.target.value as 'FREE' | 'PRO')}
                      options={[{ value: 'FREE', label: 'FREE' }, { value: 'PRO', label: 'PRO' }]}
                      disabled={savingId === acc.id}
                      className="w-28"
                    />
                  </td>
                  <td className="px-6 py-4 text-gray-500">{formatDateOnly(acc.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
