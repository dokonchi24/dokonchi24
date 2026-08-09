'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { Store, Member } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { isOwnerOrManager } from '@/lib/auth';

export default function SettingsPage() {
  const { session, updateStore } = useAuth();
  const { t } = useLang();
  const { show } = useNotice();

  const [stores, setStores] = useState<Store[]>([]);
  const [members, setMembers] = useState<Member[]>([]);

  const [storeModal, setStoreModal] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [storeAddress, setStoreAddress] = useState('');

  const [memberModal, setMemberModal] = useState(false);
  const [memberForm, setMemberForm] = useState({ name: '', email: '', password: '', role: 'CASHIER', storeId: '' });

  const canManage = isOwnerOrManager(session);

  const load = useCallback(async () => {
    if (!session?.accountId) return;
    try {
      const [s, m] = await Promise.all([
        api.stores.list(session.accountId, session.token),
        canManage ? api.members.list(session.accountId, session.token) : Promise.resolve([]),
      ]);
      setStores(s);
      setMembers(m);
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }, [session, show, canManage]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function saveStore() {
    if (!storeName || !session?.accountId) return;
    try {
      const store = await api.stores.create(session.accountId, session.token, {
        name: storeName.trim(),
        address: storeAddress.trim() || undefined,
        timezone: 'Asia/Tashkent',
      });
      show(t('common.success'), 'success');
      setStoreModal(false);
      setStoreName('');
      setStoreAddress('');
      setStores(prev => [...prev, store]);
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }

  async function removeMember(membershipId: string) {
    if (!session?.accountId) return;
    if (!confirm(t('settings.removeConfirm'))) return;
    try {
      await api.members.remove(session.accountId, membershipId, session.token);
      show(t('common.success'), 'success');
      setMembers(prev => prev.filter(m => m.membershipId !== membershipId));
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }

  async function saveMember() {
    if (!memberForm.name || !memberForm.email || !memberForm.password || !session?.accountId) {
      show(t('auth.fillAllFields'), 'warning');
      return;
    }
    try {
      const m = await api.members.create(session.accountId, session.token, {
        ...memberForm,
        storeId: memberForm.storeId || null,
      });
      show(t('common.success'), 'success');
      setMemberModal(false);
      setMemberForm({ name: '', email: '', password: '', role: 'CASHIER', storeId: '' });
      setMembers(prev => [...prev, m]);
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }

  const roleOptions = [
    { value: 'CASHIER', label: t('settings.cashier') },
    { value: 'MANAGER', label: t('settings.manager') },
    { value: 'ACCOUNTANT', label: t('settings.accountant') },
  ];

  const roleBadge = (role: string) => {
    if (role === 'OWNER') return <Badge variant="warning">{t('settings.owner')}</Badge>;
    if (role === 'MANAGER') return <Badge variant="blue">{t('settings.manager')}</Badge>;
    if (role === 'CASHIER') return <Badge variant="success">{t('settings.cashier')}</Badge>;
    return <Badge>{role}</Badge>;
  };

  return (
    <div className="p-4 sm:p-6 space-y-8">
      <h1 className="text-xl font-semibold text-gray-900">{t('settings.title')}</h1>

      {/* Stores */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-3 gap-3">
          <h2 className="text-base font-medium text-gray-700">{t('settings.stores')}</h2>
          {canManage && <Button size="sm" onClick={() => setStoreModal(true)}>{t('settings.addStore')}</Button>}
        </div>
        {session?.storeLocked && (
          <p className="text-sm text-gray-400 mb-3">{t('settings.singleStore')}</p>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(session?.storeLocked ? stores.filter(s => s.id === session.storeId) : stores).map(store => (
            <div
              key={store.id}
              className={`bg-white rounded-xl border p-4 transition-colors ${session?.storeLocked ? '' : 'cursor-pointer'} ${session?.storeId === store.id ? 'border-indigo-500 ring-1 ring-indigo-300' : 'border-gray-200 hover:border-gray-300'}`}
              onClick={session?.storeLocked ? undefined : () => updateStore(store.id, store.name)}
            >
              <div className="font-medium text-gray-900">{store.name}</div>
              {store.address && <div className="text-sm text-gray-500 mt-0.5">{store.address}</div>}
              {session?.storeId === store.id && (
                <div className="mt-2"><Badge variant="blue">{t('settings.selected')}</Badge></div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Members */}
      {canManage && (
        <section>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-3 gap-3">
            <h2 className="text-base font-medium text-gray-700">{t('settings.members')}</h2>
            <Button size="sm" onClick={() => setMemberModal(true)}>{t('settings.addMember')}</Button>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="w-full text-base min-w-[640px]">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr className="text-left text-sm text-gray-500 uppercase tracking-widest">
                  <th className="px-6 py-4 font-medium">{t('auth.name')}</th>
                  <th className="px-6 py-4 font-medium">Email</th>
                  <th className="px-6 py-4 font-medium">{t('settings.role')}</th>
                  <th className="px-6 py-4 font-medium">{t('common.store')}</th>
                  <th className="px-6 py-4"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {members.length === 0 ? (
                  <tr key="empty"><td colSpan={5} className="p-8 text-center text-gray-400">{t('settings.noMembers')}</td></tr>
                ) : members.map(m => (
                  <tr key={m.membershipId} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium text-gray-900">{m.name}</td>
                    <td className="px-6 py-4 text-gray-600">{m.email}</td>
                    <td className="px-6 py-4">{roleBadge(m.role)}</td>
                    <td className="px-6 py-4 text-gray-500">{m.storeId ?? t('common.allStores')}</td>
                    <td className="px-6 py-4 text-right">
                      {m.role !== 'OWNER' && m.userId !== session?.userId && (
                        <button onClick={() => removeMember(m.membershipId)} className="text-sm text-red-500 hover:underline">
                          {t('common.delete')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Add store modal */}
      <Modal open={storeModal} onClose={() => setStoreModal(false)} title={t('settings.addStore')} size="sm">
        <div className="space-y-3">
          <Input label={t('common.store')} value={storeName} onChange={e => setStoreName(e.target.value)} autoFocus />
          <Input label={t('settings.storeAddress')} value={storeAddress} onChange={e => setStoreAddress(e.target.value)} />
          <div className="flex gap-3 pt-2">
            <Button onClick={saveStore} className="flex-1">{t('common.save')}</Button>
            <Button variant="secondary" onClick={() => setStoreModal(false)} className="flex-1">{t('common.cancel')}</Button>
          </div>
        </div>
      </Modal>

      {/* Add member modal */}
      <Modal open={memberModal} onClose={() => setMemberModal(false)} title={t('settings.addMember')} size="md">
        <div className="space-y-3">
          <Input label={t('auth.name')} value={memberForm.name} onChange={e => setMemberForm(f => ({ ...f, name: e.target.value }))} autoFocus />
          <Input label={t('auth.email')} type="email" value={memberForm.email} onChange={e => setMemberForm(f => ({ ...f, email: e.target.value }))} />
          <Input label={t('auth.password')} type="password" value={memberForm.password} onChange={e => setMemberForm(f => ({ ...f, password: e.target.value }))} />
          <Select label={t('settings.role')} value={memberForm.role} onChange={e => setMemberForm(f => ({ ...f, role: e.target.value }))} options={roleOptions} />
          <Select
            label={t('common.store')}
            value={memberForm.storeId}
            onChange={e => setMemberForm(f => ({ ...f, storeId: e.target.value }))}
            options={[{ value: '', label: t('common.allStores') }, ...stores.map(s => ({ value: s.id, label: s.name }))]}
          />
          <div className="flex gap-3 pt-2">
            <Button onClick={saveMember} className="flex-1">{t('common.save')}</Button>
            <Button variant="secondary" onClick={() => setMemberModal(false)} className="flex-1">{t('common.cancel')}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
