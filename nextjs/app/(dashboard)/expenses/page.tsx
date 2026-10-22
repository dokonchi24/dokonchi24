'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { Expense } from '@/lib/types';
import { money, formatDateOnly } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';

const CATEGORIES = ['Ijara', 'Zakupka', 'Yetkazib berish', 'Maosh', 'Kommunal', 'Reklama', 'Elektr', 'Gaz', 'Boshqa'];
const PAYMENTS = ['CASH', 'CARD', 'TRANSFER'];

export default function ExpensesPage() {
  const { session } = useAuth();
  const { t } = useLang();
  const { show } = useNotice();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalExpenses, setTotalExpenses] = useState(0);
  const PAGE_SIZE = 50;
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ description: '', amount: '', category: CATEGORIES[0], paymentMethod: 'CASH', comment: '' });

  const load = useCallback(async () => {
    if (!session?.accountId || !session?.storeId) return;
    setLoading(true);
    try {
      const data = await api.expenses.page(session.accountId, session.storeId, session.token, page - 1, PAGE_SIZE);
      setExpenses(data.items);
      setTotal(data.total);
      setTotalPages(Math.max(1, data.totalPages));
      setTotalExpenses(Number(data.totalAmount));
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [session, show, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function save() {
    if (!form.description || !form.amount) { show(t('common.fillFields'), 'warning'); return; }
    if (!session?.accountId || !session?.storeId) return;
    try {
      await api.expenses.create(session.accountId, session.storeId, session.token, {
        description: form.description.trim(),
        amount: parseFloat(form.amount),
        category: form.category,
        paymentMethod: form.paymentMethod,
        comment: form.comment,
      });
      show(t('common.success'), 'success');
      setModal(false);
      setForm({ description: '', amount: '', category: CATEGORIES[0], paymentMethod: 'CASH', comment: '' });
      load();
    } catch (err) {
      show((err as Error).message, 'error');
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-xl font-semibold text-gray-900">{t('expenses.title')}</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-500">{t('analytics.total')}: <b className="text-red-600 text-base">{money(totalExpenses)}</b></span>
          <Button onClick={() => setModal(true)}>{t('expenses.add')}</Button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-400">{t('common.loading')}</div>
        ) : (
          <table className="w-full text-base min-w-[560px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr className="text-left text-sm text-gray-500 uppercase tracking-widest">
                <th className="px-6 py-4 font-medium">{t('sales.date')}</th>
                <th className="px-6 py-4 font-medium">{t('expenses.description')}</th>
                <th className="px-6 py-4 font-medium">{t('expenses.category')}</th>
                <th className="px-6 py-4 font-medium text-right">{t('expenses.amount')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {expenses.length === 0 ? (
                <tr><td colSpan={4} className="p-8 text-center text-gray-400">{t('expenses.empty')}</td></tr>
              ) : expenses.map(e => (
                <tr key={e.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-gray-500 text-sm">{formatDateOnly(e.createdAt)}</td>
                  <td className="px-6 py-4 font-medium text-gray-900">{e.description}</td>
                  <td className="px-6 py-4 text-gray-600">{e.category}</td>
                  <td className="px-6 py-4 text-right font-semibold text-red-600">{money(e.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && total > PAGE_SIZE && (
          <div className="flex flex-col gap-3 border-t border-gray-100 bg-gray-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span className="text-sm text-gray-500">
              {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} / {total}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage(current => Math.max(1, current - 1))}
                disabled={page === 1}
                className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-600 disabled:opacity-40"
              >‹</button>
              <span className="min-w-16 text-center text-sm text-gray-500">{page} / {totalPages}</span>
              <button
                type="button"
                onClick={() => setPage(current => Math.min(totalPages, current + 1))}
                disabled={page === totalPages}
                className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-600 disabled:opacity-40"
              >›</button>
            </div>
          </div>
        )}
      </div>

      <Modal open={modal} onClose={() => setModal(false)} title={t('expenses.add')} size="md">
        <div className="space-y-3">
          <Input label={t('expenses.description')} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} autoFocus />
          <Input label={t('expenses.amount')} type="number" min="0" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
          <Select label={t('expenses.category')} value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} options={CATEGORIES.map(c => ({ value: c, label: c }))} />
          <Select label={t('expenses.payment')} value={form.paymentMethod} onChange={e => setForm(f => ({ ...f, paymentMethod: e.target.value }))} options={PAYMENTS.map(p => ({ value: p, label: p }))} />
          <Input label={t('expenses.comment')} value={form.comment} onChange={e => setForm(f => ({ ...f, comment: e.target.value }))} />
          <div className="flex gap-3 pt-2">
            <Button onClick={save} className="flex-1">{t('common.save')}</Button>
            <Button variant="secondary" onClick={() => setModal(false)} className="flex-1">{t('common.cancel')}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
