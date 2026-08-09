'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { Sale } from '@/lib/types';
import { money, formatDate, shortId } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

// Локальная дата (не UTC!) — иначе с 00:00 до 05:00 по Ташкенту фильтр
// «сегодня» указывает на вчерашний день и свежие продажи не видны.
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function monthStartISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

export default function SalesPage() {
  const { session } = useAuth();
  const { t } = useLang();
  const { show } = useNotice();
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(false);
  const [from, setFrom] = useState(monthStartISO());
  const [to, setTo] = useState(todayISO());
  const [returning, setReturning] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [totalProfit, setTotalProfit] = useState(0);
  const PAGE_SIZE = 50;

  const load = useCallback(async () => {
    if (!session?.accountId || !session?.storeId) return;
    setLoading(true);
    try {
      // T00:00:00 / T23:59:59.999 без Z — парсится как локальное время,
      // так весь местный день попадает в диапазон целиком
      const fromISO = from ? new Date(from + 'T00:00:00').toISOString() : undefined;
      const toISO = to ? new Date(to + 'T23:59:59.999').toISOString() : undefined;
      const data = await api.sales.page(session.accountId, session.storeId, session.token, {
        from: fromISO,
        to: toISO,
        page: page - 1,
        size: PAGE_SIZE,
      });
      setSales(data.items);
      setTotal(data.total);
      setTotalPages(Math.max(1, data.totalPages));
      setTotalRevenue(Number(data.revenue));
      setTotalProfit(Number(data.profit));
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [session, show, from, to, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function doReturn(saleId: string) {
    if (!session?.accountId || !session?.storeId) return;
    if (!confirm(t('sales.returnConfirm'))) return;
    setReturning(saleId);
    try {
      await api.sales.returnSale(session.accountId, session.storeId, saleId, session.token);
      show(t('sales.returnDone'), 'success');
      load();
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setReturning(null);
    }
  }

  const paymentBadge = (method: string) => {
    if (method === 'CASH') return <Badge variant="success">{t('pos.cash')}</Badge>;
    if (method === 'CARD') return <Badge variant="blue">{t('pos.card')}</Badge>;
    if (method === 'CREDIT') return <Badge variant="warning">{t('pos.credit')}</Badge>;
    return <Badge>{t('pos.transfer')}</Badge>;
  };

  const statusBadge = (status: string) => {
    if (status === 'RETURNED') return <Badge variant="danger">{t('sales.returned')}</Badge>;
    return null;
  };

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-xl font-semibold text-gray-900">{t('sales.title')}</h1>
        <div className="flex gap-4 text-sm text-gray-500">
          <span>{t('analytics.revenue')}: <b className="text-gray-900">{money(totalRevenue)}</b></span>
          <span>{t('sales.profit')}: <b className="text-green-600">{money(totalProfit)}</b></span>
        </div>
      </div>

      {/* Date filter */}
      <div className="flex items-center gap-3 bg-white border border-gray-200 rounded-xl px-4 py-3 flex-wrap">
        <span className="text-sm text-gray-500 font-medium">{t('sales.period')}:</span>
        <input
          type="date"
          value={from}
          onChange={e => { setFrom(e.target.value); setPage(1); }}
          className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-indigo-400"
        />
        <span className="text-gray-400">—</span>
        <input
          type="date"
          value={to}
          onChange={e => { setTo(e.target.value); setPage(1); }}
          className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:border-indigo-400"
        />
        <Button size="sm" variant="secondary" onClick={() => { setFrom(todayISO()); setTo(todayISO()); setPage(1); }}>{t('common.today')}</Button>
        <Button size="sm" variant="secondary" onClick={() => { setFrom(monthStartISO()); setTo(todayISO()); setPage(1); }}>{t('analytics.month')}</Button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-400">{t('common.loading')}</div>
        ) : (
          <table className="w-full text-base min-w-[720px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr className="text-left text-sm text-gray-500 uppercase tracking-widest">
                <th className="px-6 py-4 font-medium">{t('sales.date')}</th>
                <th className="px-6 py-4 font-medium">{t('sales.id')}</th>
                <th className="px-6 py-4 font-medium text-right">{t('sales.total')}</th>
                <th className="px-6 py-4 font-medium text-right">{t('sales.profit')}</th>
                <th className="px-6 py-4 font-medium">{t('sales.payment')}</th>
                <th className="px-6 py-4 font-medium">{t('common.status')}</th>
                <th className="px-6 py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {sales.length === 0 ? (
                <tr key="empty"><td colSpan={7} className="p-8 text-center text-gray-400">{t('sales.empty')}</td></tr>
              ) : sales.map(sale => (
                <tr key={sale.id} className={`hover:bg-gray-50 ${sale.status === 'RETURNED' ? 'opacity-60' : ''}`}>
                  <td className="px-6 py-4 text-gray-600">{formatDate(sale.createdAt)}</td>
                  <td className="px-6 py-4 font-mono text-sm text-gray-500">{shortId(sale.id)}</td>
                  <td className={`px-4 py-3 text-right font-semibold ${sale.status === 'RETURNED' ? 'text-red-500 line-through' : 'text-gray-900'}`}>{money(sale.total)}</td>
                  <td className="px-6 py-4 text-right text-green-600 font-medium">{money(sale.profit)}</td>
                  <td className="px-6 py-4">{paymentBadge(sale.paymentMethod)}</td>
                  <td className="px-6 py-4">{statusBadge(sale.status)}</td>
                  <td className="px-6 py-4 text-right">
                    {sale.status === 'COMPLETED' && (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => doReturn(sale.id)}
                        disabled={returning === sale.id}
                      >
                        {returning === sale.id ? '...' : t('sales.return')}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && total > PAGE_SIZE && (
          <div className="flex items-center justify-between gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4">
            <span className="text-sm text-gray-500">
              {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} / {total}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage(current => Math.max(1, current - 1))}
                disabled={page === 1}
                className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-600 disabled:cursor-not-allowed disabled:opacity-40"
              >‹</button>
              <span className="min-w-16 text-center text-sm text-gray-500">{page} / {totalPages}</span>
              <button
                type="button"
                onClick={() => setPage(current => Math.min(totalPages, current + 1))}
                disabled={page === totalPages}
                className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-600 disabled:cursor-not-allowed disabled:opacity-40"
              >›</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
