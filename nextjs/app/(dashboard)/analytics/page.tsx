'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { AnalyticsResponse, MetricSummary } from '@/lib/types';
import { money, qty } from '@/lib/utils';
import {
  ResponsiveContainer,
  LineChart, Line,
  BarChart, Bar,
  PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip,
  Legend,
} from 'recharts';

function MetricCard({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  // Длинные суммы (миллиарды) не влезают в карточку: money() разделяет разряды
  // неразрывными пробелами, поэтому перенос не срабатывает — уменьшаем шрифт по длине.
  const size = value.length > 13 ? 'text-base' : value.length > 10 ? 'text-lg' : value.length > 8 ? 'text-xl' : 'text-2xl';
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 min-w-0">
      <div className="text-sm text-gray-500 mb-1">{label}</div>
      <div className={`${size} font-bold leading-tight break-words ${color ?? 'text-gray-900'}`} title={value}>{value}</div>
      {sub && <div className="text-sm text-gray-400 mt-1">{sub}</div>}
    </div>
  );
}

interface MetricLabels {
  checks: string; revenue: string; cost: string; grossProfit: string; expenses: string; netProfit: string;
}

function PeriodSection({ title, data, labels }: { title: string; data: MetricSummary; labels: MetricLabels }) {
  return (
    <div>
      <h2 className="text-sm font-medium text-gray-500 mb-3 uppercase tracking-wider">{title}</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <MetricCard label={labels.checks} value={String(data.checks)} />
        <MetricCard label={labels.revenue} value={money(data.revenue)} />
        <MetricCard label={labels.cost} value={money(data.cost)} />
        <MetricCard label={labels.grossProfit} value={money(data.grossProfit)} color="text-green-600" />
        <MetricCard label={labels.expenses} value={money(data.expenses)} color="text-red-500" />
        <MetricCard
          label={labels.netProfit}
          value={money(data.netProfit)}
          color={data.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}
        />
      </div>
    </div>
  );
}

type Period = 'today' | 'week' | 'month' | 'year' | 'allTime';

const PERIODS = [
  { key: 'today', label: 'common.today' },
  { key: 'week', label: 'analytics.week' },
  { key: 'month', label: 'analytics.month' },
  { key: 'year', label: 'analytics.year' },
  { key: 'allTime', label: 'analytics.allTime' },
] as const;

export default function AnalyticsPage() {
  const { session } = useAuth();
  const { t } = useLang();
  const { show } = useNotice();
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [activePeriod, setActivePeriod] = useState<Period>('today');
  const [lowStockPage, setLowStockPage] = useState(1);
  const LOW_STOCK_PAGE_SIZE = 10;
  const [topSort, setTopSort] = useState<'quantity' | 'revenue' | 'profit'>('revenue');

  const load = useCallback(async () => {
    if (!session?.accountId || !session?.storeId) return;
    setLoading(true);
    try {
      const res = await api.analytics.get(session.accountId, session.storeId, session.token);
      setData(res);
    } catch (err) {
      show((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [session, show]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  if (loading || !data) {
    return <div className="p-6 text-sm text-gray-400">{t('common.loading')}</div>;
  }

  const currentData = data[activePeriod];
  const metricLabels: MetricLabels = {
    checks: t('analytics.checks'), revenue: t('analytics.revenue'), cost: t('analytics.cost'),
    grossProfit: t('analytics.grossProfit'), expenses: t('analytics.expenses'), netProfit: t('analytics.netProfit'),
  };

  const trendData = (data.trend ?? []).map(p => ({
    date: p.date.slice(5),
    revenue: Number(p.revenue),
    profit: Number(p.profit),
    checks: Number(p.checks),
  }));

  const pb = data.paymentBreakdown;
  const payData = pb ? [
    { name: t('pos.cash'), value: pb.cashCount, color: '#22c55e' },
    { name: t('pos.card'), value: pb.cardCount, color: '#6366f1' },
    { name: t('pos.transfer'), value: pb.transferCount, color: '#a855f7' },
  ].filter(d => d.value > 0) : [];

  // Компактная подпись оси Y: миллиарды не должны растягивать шкалу
  const fmtMoney = (v: number) =>
    v >= 1_000_000_000 ? `${(v / 1_000_000_000).toFixed(1)}B`
    : v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M`
    : v >= 1_000 ? `${Math.round(v / 1_000)}K`
    : String(v);

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <h1 className="text-xl font-semibold text-gray-900">{t('analytics.title')}</h1>

      {/* Charts row */}
      {trendData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

          {/* Line: Revenue + Profit trend */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-4">
            <div className="text-sm font-medium text-gray-700 mb-3">{t('analytics.trend30')}</div>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={trendData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                <YAxis tickFormatter={fmtMoney} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={42} />
                <Tooltip formatter={(v) => money(Number(v))} labelStyle={{ fontSize: 12 }} contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 4 }} />
                <Line type="monotone" dataKey="revenue" name={t('analytics.revenue')} stroke="#6366f1" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="profit" name={t('sales.profit')} stroke="#22c55e" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Right column: Bar checks + Donut */}
          <div className="flex flex-col gap-4">

            {/* Bar: daily checks last 14 days */}
            <div className="bg-white rounded-xl border border-gray-200 p-4 flex-1">
              <div className="text-sm font-medium text-gray-700 mb-3">{t('analytics.checks14')}</div>
              <ResponsiveContainer width="100%" height={70}>
                <BarChart data={trendData.slice(-14)} margin={{ top: 0, right: 4, bottom: 0, left: 0 }}>
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                  <Tooltip formatter={(v) => [String(v), t('analytics.checks')]} contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }} />
                  <Bar dataKey="checks" fill="#6366f1" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Donut: payment methods */}
            {payData.length > 0 && (
              <div className="bg-white rounded-xl border border-gray-200 p-4 flex-1">
                <div className="text-sm font-medium text-gray-700 mb-2">{t('analytics.paymentMonth')}</div>
                <div className="flex items-center gap-3">
                  <PieChart width={80} height={80}>
                    <Pie data={payData} dataKey="value" cx={35} cy={35} innerRadius={22} outerRadius={36} strokeWidth={0}>
                      {payData.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Pie>
                  </PieChart>
                  <div className="space-y-1 text-sm">
                    {payData.map(d => (
                      <div key={d.name} className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: d.color }} />
                        <span className="text-gray-600">{d.name}</span>
                        <span className="font-semibold text-gray-900 ml-auto pl-2">{d.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Period tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit max-w-full overflow-x-auto">
        {PERIODS.map(p => (
          <button
            key={p.key}
            onClick={() => setActivePeriod(p.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activePeriod === p.key
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {t(p.label)}
          </button>
        ))}
      </div>

      {/* Active period metrics */}
      <PeriodSection title={t(PERIODS.find(p => p.key === activePeriod)!.label)} data={currentData} labels={metricLabels} />

      {/* Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top products */}
        {(() => {
          const SORT_TABS: { key: typeof topSort; label: string }[] = [
            { key: 'revenue', label: t('analytics.revenue') },
            { key: 'profit',  label: t('sales.profit') },
            { key: 'quantity', label: t('analytics.quantity') },
          ];
          const sorted = [...data.topProducts].sort((a, b) => Number(b[topSort]) - Number(a[topSort]));
          return (
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <h3 className="font-medium text-gray-900">
                  {t('analytics.topProducts')}
                  <span className="text-sm text-gray-400 font-normal ml-1">({t('analytics.last30')})</span>
                </h3>
                <div className="flex gap-1 bg-gray-100 rounded-lg p-0.5 w-fit">
                  {SORT_TABS.map(tab => (
                    <button
                      key={tab.key}
                      onClick={() => setTopSort(tab.key)}
                      className={`px-3 py-1 rounded-md text-sm font-medium transition-colors ${
                        topSort === tab.key
                          ? 'bg-white text-gray-900 shadow-sm'
                          : 'text-gray-500 hover:text-gray-700'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
              <table className="w-full text-base">
                <tbody className="divide-y divide-gray-100">
                  {sorted.length === 0 ? (
                    <tr><td className="p-6 text-center text-gray-400">{t('common.noData')}</td></tr>
                  ) : sorted.map((p, i) => (
                    <tr key={p.productId} className="hover:bg-gray-50">
                      <td className="px-6 py-4 text-gray-400 text-sm w-8">#{i + 1}</td>
                      <td className="px-6 py-4 font-medium text-gray-900">{p.name}</td>
                      <td className="px-6 py-4 text-right text-gray-600">
                        {topSort === 'quantity'
                          ? qty(p.quantity)
                          : <span className={topSort === 'profit' ? 'text-green-600 font-semibold' : ''}>
                              {money(topSort === 'revenue' ? p.revenue : p.profit)}
                            </span>
                        }
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })()}

        {/* Low stock */}
        {(() => {
          const loadedLs = data.lowStock.length;
          const totalLs = data.lowStockTotal ?? loadedLs;
          const totalLsPages = Math.max(1, Math.ceil(loadedLs / LOW_STOCK_PAGE_SIZE));
          const curLsPage = Math.min(lowStockPage, totalLsPages);
          const lsSlice = data.lowStock.slice((curLsPage - 1) * LOW_STOCK_PAGE_SIZE, curLsPage * LOW_STOCK_PAGE_SIZE);
          return (
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
                <h3 className="font-medium text-gray-900">{t('analytics.lowStock')} <span className="text-sm text-gray-400 font-normal">(≤ 5)</span></h3>
                <div className="flex items-center gap-3">
                  {totalLs > 0 && (
                    <span className="text-sm text-gray-400">
                      {loadedLs < totalLs ? `${loadedLs} / ${totalLs}` : totalLs} ta
                    </span>
                  )}
                  {loadedLs < totalLs && (
                    <Link href="/purchase" className="text-sm font-medium text-indigo-600 hover:underline">
                      {t('purchase.title')} →
                    </Link>
                  )}
                </div>
              </div>
              <table className="w-full text-base">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr className="text-sm text-gray-500 uppercase tracking-widest text-left">
                    <th className="px-6 py-4 font-medium">{t('common.product')}</th>
                    <th className="px-6 py-3 font-medium text-right">{t('analytics.cost')}</th>
                    <th className="px-6 py-3 font-medium text-right">{t('common.price')}</th>
                    <th className="px-6 py-3 font-medium text-right">{t('common.stock')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {loadedLs === 0 ? (
                    <tr><td colSpan={4} className="p-6 text-center text-gray-400">{t('analytics.healthy')}</td></tr>
                  ) : lsSlice.map(p => (
                    <tr key={p.productId} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{p.name}</div>
                        <div className="text-sm mt-0.5">
                          {p.status === 'OUT_OF_STOCK'
                            ? <span className="text-red-500 font-medium">{t('analytics.outOfStock')}</span>
                            : <span className="text-yellow-600">{t('analytics.low')}</span>
                          }
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right text-gray-500">{money(p.purchasePrice)}</td>
                      <td className="px-6 py-4 text-right text-gray-700">{money(p.salePrice)}</td>
                      <td className="px-6 py-4 text-right">
                        <span className={`font-semibold ${p.quantity <= 0 ? 'text-red-600' : 'text-yellow-600'}`}>
                          {qty(p.quantity)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {loadedLs > LOW_STOCK_PAGE_SIZE && (
                <div className="flex flex-col gap-3 border-t border-gray-100 bg-gray-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <span className="text-sm text-gray-400">
                    {(curLsPage - 1) * LOW_STOCK_PAGE_SIZE + 1}–{Math.min(curLsPage * LOW_STOCK_PAGE_SIZE, loadedLs)} / {loadedLs}
                  </span>
                  <div className="flex max-w-full gap-1 overflow-x-auto">
                    <button
                      onClick={() => setLowStockPage(p => Math.max(1, p - 1))}
                      disabled={curLsPage === 1}
                      className="px-3 py-1.5 text-sm rounded-lg text-gray-500 hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed"
                    >‹</button>
                    {Array.from({ length: totalLsPages }, (_, i) => i + 1).map(p => (
                      <button
                        key={p}
                        onClick={() => setLowStockPage(p)}
                        className={`min-w-[32px] px-2.5 py-1.5 text-sm rounded-lg font-medium transition-colors ${
                          curLsPage === p ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:bg-gray-200'
                        }`}
                      >{p}</button>
                    ))}
                    <button
                      onClick={() => setLowStockPage(p => Math.min(totalLsPages, p + 1))}
                      disabled={curLsPage === totalLsPages}
                      className="px-3 py-1.5 text-sm rounded-lg text-gray-500 hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed"
                    >›</button>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
}
