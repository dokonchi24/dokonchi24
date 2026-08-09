'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type { AssistantUsageStatus, GrowthOpportunityItem, GrowthOpportunityReason, GrowthOpportunityReport } from '@/lib/types';
import { money, qty } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

export default function GrowthPage() {
  const { session } = useAuth();
  const { lang } = useLang();
  const { show } = useNotice();
  const copy = {
    uz: {
      title: "O'sish imkoniyatlari", subtitle: "Tizim savdo, marja va qoldiqni taqqoslab, aniq harakatlarni taklif qiladi.",
      noCategories: "Hozircha tahlil kategoriyalar bo'yicha emas, alohida mahsulotlar va butun do'kon bo'yicha ishlaydi.",
      period: 'Tahlil davri', days: 'kun', revenue: 'Joriy tushum', previous: 'Oldingi davr', growth: "O'sish",
      margin: 'Marja', opportunities: 'Imkoniyatlar', product: 'Mahsulot', signal: 'Signal', metrics: "Ko'rsatkichlar", action: 'Tavsiya',
      explain: 'AI bilan rejani tushuntirish', aiTitle: 'AI harakat rejasi', loading: 'Hisoblanmoqda...', empty: "Tahlil uchun sotuvlar yetarli emas.",
      out: 'Sotuv bor, qoldiq yo‘q', low: 'Qoldiq tez tugaydi', growing: 'Talab o‘smoqda', highMargin: 'Yuqori marja', bestseller: 'Savdo yetakchisi',
      restock: 'Zaxirani darhol to‘ldiring', buy: '14 kunlik zaxira uchun xarid', increase: 'Zaxirani oshiring', promote: 'Ko‘rinadigan joyga qo‘ying va mavjudligini saqlang', protect: 'Doimiy qoldiqni saqlang',
      notConfigured: "AI kaliti hali sozlanmagan. Deterministik tavsiyalar ishlashda davom etadi.", unavailable: 'AI hozir javob bera olmadi.',
    },
    ru: {
      title: 'Возможности роста', subtitle: 'Система сравнивает продажи, маржу и остатки и предлагает конкретные действия.',
      noCategories: 'Пока анализ работает не по категориям, а по отдельным товарам и магазину в целом.',
      period: 'Период анализа', days: 'дней', revenue: 'Текущая выручка', previous: 'Предыдущий период', growth: 'Рост',
      margin: 'Маржа', opportunities: 'Возможности', product: 'Товар', signal: 'Сигнал', metrics: 'Показатели', action: 'Рекомендация',
      explain: 'Объяснить план с помощью ИИ', aiTitle: 'План действий от ИИ', loading: 'Выполняется расчёт...', empty: 'Продаж пока недостаточно для анализа.',
      out: 'Есть продажи, но нет остатка', low: 'Запас скоро закончится', growing: 'Спрос растёт', highMargin: 'Высокая маржа', bestseller: 'Лидер продаж',
      restock: 'Срочно восстановить запас', buy: 'Закупить для запаса на 14 дней', increase: 'Увеличить запас', promote: 'Разместить заметнее и поддерживать наличие', protect: 'Не допускать отсутствия товара',
      notConfigured: 'Ключ ИИ пока не настроен. Расчётные рекомендации продолжают работать.', unavailable: 'ИИ сейчас не смог подготовить ответ.',
    },
    en: {
      title: 'Growth opportunities', subtitle: 'The system compares sales, margin, and stock to recommend concrete actions.',
      noCategories: 'For now, analysis runs by individual product and the whole store, not by category.',
      period: 'Analysis period', days: 'days', revenue: 'Current revenue', previous: 'Previous period', growth: 'Growth',
      margin: 'Margin', opportunities: 'Opportunities', product: 'Product', signal: 'Signal', metrics: 'Metrics', action: 'Recommendation',
      explain: 'Explain the plan with AI', aiTitle: 'AI action plan', loading: 'Calculating...', empty: 'There are not enough sales to analyze yet.',
      out: 'Sales exist but stock is empty', low: 'Stock will run out soon', growing: 'Demand is growing', highMargin: 'High margin', bestseller: 'Bestseller',
      restock: 'Restore stock immediately', buy: 'Purchase enough for 14 days', increase: 'Increase stock', promote: 'Place more visibly and keep in stock', protect: 'Prevent this product from going out of stock',
      notConfigured: 'The AI key is not configured yet. Deterministic recommendations still work.', unavailable: 'AI could not prepare a response right now.',
    },
  }[lang];

  const [analysisDays, setAnalysisDays] = useState(30);
  const [report, setReport] = useState<GrowthOpportunityReport | null>(null);
  const [status, setStatus] = useState<AssistantUsageStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [advice, setAdvice] = useState('');

  const load = useCallback(async () => {
    if (!session?.accountId || !session.storeId) return;
    setLoading(true);
    try {
      const [growthReport, aiStatus] = await Promise.all([
        api.growth.report(session.accountId, session.storeId, session.token, analysisDays),
        api.assistant.status(session.accountId, session.storeId, session.token),
      ]);
      setReport(growthReport);
      setStatus(aiStatus);
      setAdvice('');
    } catch (error) {
      show((error as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [analysisDays, session, show]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function explainWithAi() {
    if (!session?.accountId || !session.storeId || !report) return;
    setAiLoading(true);
    try {
      const question = lang === 'uz'
        ? `${analysisDays} kunlik o'sish imkoniyatlarini tushuntiring va 3–5 aniq harakatdan iborat reja tuzing.`
        : lang === 'en'
          ? `Explain the growth opportunities for ${analysisDays} days and create a concrete 3–5 step action plan.`
          : `Объясни возможности роста за ${analysisDays} дней и составь конкретный план из 3–5 действий.`;
      const result = await api.assistant.chat(session.accountId, session.storeId, session.token, {
        message: question, history: [], language: lang, analysisDays,
        coverageDays: 14, detailed: true,
      });
      setStatus(result.usage);
      setAdvice(result.available && result.answer ? result.answer : copy.unavailable);
    } catch (error) {
      show((error as Error).message, 'error');
    } finally {
      setAiLoading(false);
    }
  }

  const reasonCopy: Record<GrowthOpportunityReason, string> = {
    OUT_OF_STOCK: copy.out, LOW_STOCK: copy.low, GROWING_DEMAND: copy.growing,
    HIGH_MARGIN: copy.highMargin, BESTSELLER: copy.bestseller,
  };

  function action(item: GrowthOpportunityItem) {
    if (item.reason === 'OUT_OF_STOCK') return `${copy.restock}: ${qty(item.suggestedPurchaseQuantity)}`;
    if (item.reason === 'LOW_STOCK') return `${copy.buy}: ${qty(item.suggestedPurchaseQuantity)}`;
    if (item.reason === 'GROWING_DEMAND') return `${copy.increase} ${item.suggestedStockIncreasePercent}%`;
    if (item.reason === 'HIGH_MARGIN') return copy.promote;
    return copy.protect;
  }

  function badge(reason: GrowthOpportunityReason) {
    const variant = reason === 'OUT_OF_STOCK' ? 'danger' : reason === 'LOW_STOCK' ? 'warning' : reason === 'GROWING_DEMAND' ? 'success' : 'blue';
    return <Badge variant={variant}>{reasonCopy[reason]}</Badge>;
  }

  if (loading || !report) return <div className="p-10 text-center text-sm text-gray-400">{copy.loading}</div>;

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div><h1 className="text-xl font-semibold text-gray-900">{copy.title}</h1><p className="mt-1 text-sm text-gray-500">{copy.subtitle}</p></div>
        <label className="text-sm text-gray-600">{copy.period}<select value={analysisDays} onChange={event => setAnalysisDays(Number(event.target.value))} className="ml-2 rounded-lg border border-gray-200 bg-white px-3 py-2"><option value={30}>30 {copy.days}</option><option value={60}>60 {copy.days}</option><option value={90}>90 {copy.days}</option></select></label>
      </div>

      <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">{copy.noCategories}</div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <Metric label={copy.revenue} value={money(report.currentRevenue)} />
        <Metric label={copy.previous} value={money(report.previousRevenue)} />
        <Metric label={copy.growth} value={`${report.revenueGrowthPercent > 0 ? '+' : ''}${report.revenueGrowthPercent}%`} tone={report.revenueGrowthPercent >= 0 ? 'green' : 'red'} />
        <Metric label={copy.margin} value={`${report.marginPercent}%`} />
        <Metric label={copy.opportunities} value={String(report.opportunityCount)} />
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 to-indigo-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div><div className="font-semibold text-violet-950">{copy.aiTitle}</div><div className="mt-1 text-xs text-violet-700">{status?.configured === false ? copy.notConfigured : `${status?.remainingToday ?? '—'} / ${status?.dailyLimit ?? '—'}`}</div></div>
        <Button onClick={explainWithAi} disabled={aiLoading || status?.configured === false || status?.remainingToday === 0}>{aiLoading ? copy.loading : copy.explain}</Button>
      </div>

      {advice && <div className="rounded-2xl border border-violet-200 bg-white p-5"><div className="mb-2 text-xs font-semibold uppercase tracking-wider text-violet-600">✦ {copy.aiTitle}</div><div className="whitespace-pre-wrap text-sm leading-6 text-gray-700">{advice}</div></div>}

      <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
        {report.opportunities.length === 0 ? <div className="p-10 text-center text-sm text-gray-400">{copy.empty}</div> : (
          <table className="w-full min-w-[950px] text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-left text-xs uppercase tracking-wider text-gray-500"><tr><th className="px-5 py-3">{copy.product}</th><th className="px-5 py-3">{copy.signal}</th><th className="px-5 py-3">{copy.metrics}</th><th className="px-5 py-3">{copy.action}</th></tr></thead>
            <tbody className="divide-y divide-gray-100">{report.opportunities.map(item => (
              <tr key={item.productId} className="hover:bg-gray-50"><td className="px-5 py-4 font-medium text-gray-900">{item.name}</td><td className="px-5 py-4">{badge(item.reason)}</td><td className="px-5 py-4 text-xs leading-5 text-gray-500"><div>{copy.revenue}: <b className="text-gray-800">{money(item.currentRevenue)}</b> · {copy.growth}: <b className={item.revenueGrowthPercent >= 0 ? 'text-green-600' : 'text-red-600'}>{item.revenueGrowthPercent > 0 ? '+' : ''}{item.revenueGrowthPercent}%</b></div><div>{copy.margin}: {item.marginPercent}% · {copy.days}: {item.daysOfStock ?? '—'}</div></td><td className="px-5 py-4 text-gray-700">{action(item)}</td></tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function Metric({ label, value, tone = 'default' }: { label: string; value: string; tone?: 'default' | 'green' | 'red' }) {
  const color = tone === 'green' ? 'text-green-600' : tone === 'red' ? 'text-red-600' : 'text-gray-900';
  return <div className="min-w-0 rounded-xl border border-gray-200 bg-white p-4"><div className="text-xs uppercase tracking-wider text-gray-400">{label}</div><div className={`mt-2 whitespace-nowrap text-[clamp(0.875rem,4vw,1.25rem)] font-semibold leading-tight tracking-tight tabular-nums ${color}`}>{value}</div></div>;
}
