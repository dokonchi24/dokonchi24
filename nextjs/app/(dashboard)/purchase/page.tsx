'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useNotice } from '@/components/layout/Notice';
import { useLang } from '@/components/providers/LangProvider';
import { api } from '@/lib/api';
import type {
  PurchasePriority,
  PurchaseAiAdvice,
  PurchaseSuggestion,
  PurchaseSuggestionPage,
} from '@/lib/types';
import { money, qty } from '@/lib/utils';

const PAGE_SIZE = 25;

const PRIORITY_COLOR: Record<PurchasePriority, string> = {
  CRITICAL: 'bg-red-100 text-red-700',
  LOW: 'bg-orange-100 text-orange-700',
  SOON: 'bg-yellow-100 text-yellow-700',
  OK: 'bg-green-100 text-green-700',
};

const PRIORITY_ROW: Record<PurchasePriority, string> = {
  CRITICAL: 'bg-red-50/70',
  LOW: 'bg-orange-50/70',
  SOON: 'bg-yellow-50/60',
  OK: '',
};

interface PlanSettings {
  analysisDays: number;
  coverageDays: number;
  budget?: number;
}

interface BaselineQuantity {
  plannedQty: number;
  purchasePrice: number;
}

export default function PurchasePage() {
  const { session } = useAuth();
  const { show } = useNotice();
  const { lang, t } = useLang();

  const [rows, setRows] = useState<PurchaseSuggestion[]>([]);
  const [result, setResult] = useState<PurchaseSuggestionPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [budget, setBudget] = useState('');
  const [analysisDays, setAnalysisDays] = useState(30);
  const [coverageDays, setCoverageDays] = useState(7);
  const [settings, setSettings] = useState<PlanSettings>({ analysisDays: 30, coverageDays: 7 });
  const [currentPage, setCurrentPage] = useState(1);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [baselines, setBaselines] = useState<Record<string, BaselineQuantity>>({});
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiResult, setAiResult] = useState<PurchaseAiAdvice | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const priorityLabel: Record<PurchasePriority, string> = {
    CRITICAL: t('purchase.critical'),
    LOW: t('purchase.days3'),
    SOON: t('purchase.days7'),
    OK: t('purchase.enough'),
  };

  const load = useCallback(async () => {
    if (!session?.accountId || !session?.storeId) return;
    setLoading(true);
    try {
      const data = await api.purchase.page(
        session.accountId,
        session.storeId,
        session.token,
        currentPage - 1,
        PAGE_SIZE,
        settings.analysisDays,
        settings.coverageDays,
        settings.budget,
      );
      setBaselines(previous => {
        const next = { ...previous };
        for (const row of data.items) {
          next[row.productId] = {
            plannedQty: Number(row.plannedQty),
            purchasePrice: Number(row.purchasePrice),
          };
        }
        return next;
      });
      setRows(data.items);
      setResult(data);
    } catch (error) {
      show((error as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [currentPage, session, settings, show]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  function calculatePlan() {
    const parsedBudget = budget.trim() === '' ? undefined : Math.max(0, Number(budget));
    if (parsedBudget !== undefined && !Number.isFinite(parsedBudget)) {
      show(t('common.fillFields'), 'warning');
      return;
    }
    setBaselines({});
    setOverrides({});
    setAiResult(null);
    setCurrentPage(1);
    setSettings({ analysisDays, coverageDays, budget: parsedBudget });
  }

  function effectiveQuantity(row: PurchaseSuggestion) {
    return overrides[row.productId] ?? Number(row.plannedQty);
  }

  function updateQuantity(row: PurchaseSuggestion, value: number) {
    const safeValue = Math.max(0, value);
    const original = Number(row.plannedQty);
    setOverrides(previous => {
      const next = { ...previous };
      if (safeValue === original) delete next[row.productId];
      else next[row.productId] = safeValue;
      return next;
    });
  }

  const plannedCost = Number(result?.plannedCost ?? 0);
  const totalCost = Object.entries(overrides).reduce((sum, [productId, quantity]) => {
    const baseline = baselines[productId];
    if (!baseline) return sum;
    return sum + (quantity - baseline.plannedQty) * baseline.purchasePrice;
  }, plannedCost);
  const appliedBudget = settings.budget;
  const overBudget = appliedBudget !== undefined && totalCost > appliedBudget;
  const remaining = appliedBudget === undefined ? null : appliedBudget - totalCost;
  const totalPages = Math.max(1, result?.totalPages ?? 1);
  const safePage = Math.min(currentPage, totalPages);

  function reasonLabel(row: PurchaseSuggestion) {
    switch (row.reason) {
      case 'RUNS_OUT_NOW': return t('purchase.reasonNow');
      case 'RUNS_OUT_SOON': return t('purchase.reasonSoon');
      case 'SALES_GROWING': return t('purchase.reasonGrowing');
      default: return t('purchase.reasonPeriod');
    }
  }

  async function handleExcel() {
    if (!session?.accountId || !session?.storeId) return;
    setExporting(true);
    try {
      const plan = await api.purchase.plan(
        session.accountId,
        session.storeId,
        session.token,
        settings.analysisDays,
        settings.coverageDays,
        settings.budget,
      );
      const selected = plan
        .map(row => ({ ...row, buyQty: overrides[row.productId] ?? Number(row.plannedQty) }))
        .filter(row => row.buyQty > 0);
      if (!selected.length) {
        show(t('purchase.empty'), 'warning');
        return;
      }

      const XLSX = await import('xlsx');
      const data = selected.map((row, index) => ({
        '№': index + 1,
        'Tovar nomi': row.name,
        'Shtrixkod': row.barcode ?? '',
        'Birlik': row.unit,
        'Qoldiq': Number(row.currentStock),
        '7 kun sotuv': Number(row.sold7),
        '30 kun sotuv': Number(row.sold30),
        'Tavsiya': Number(row.suggestedQty),
        'Olish miqdori': row.buyQty,
        "Narx (so'm)": Number(row.purchasePrice),
        "Jami (so'm)": row.buyQty * Number(row.purchasePrice),
        'Muhimlik': row.priority,
      }));
      const worksheet = XLSX.utils.json_to_sheet(data);
      worksheet['!cols'] = [
        { wch: 4 }, { wch: 30 }, { wch: 15 }, { wch: 8 }, { wch: 10 }, { wch: 12 },
        { wch: 13 }, { wch: 12 }, { wch: 15 }, { wch: 14 }, { wch: 14 }, { wch: 12 },
      ];
      XLSX.utils.sheet_add_json(worksheet, [{
        '№': '',
        'Tovar nomi': 'JAMI:',
        'Shtrixkod': '',
        'Birlik': '',
        'Qoldiq': '',
        '7 kun sotuv': '',
        '30 kun sotuv': '',
        'Tavsiya': '',
        'Olish miqdori': '',
        "Narx (so'm)": '',
        "Jami (so'm)": selected.reduce(
          (sum, row) => sum + row.buyQty * Number(row.purchasePrice), 0),
        'Muhimlik': '',
      }], { skipHeader: true, origin: -1 });
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Zakup');
      XLSX.writeFile(workbook, `zakup-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (error) {
      show((error as Error).message, 'error');
    } finally {
      setExporting(false);
    }
  }

  async function requestAiAdvice() {
    if (!session?.accountId || !session?.storeId || !result) return;
    setAiLoading(true);
    setAiResult(null);
    try {
      const advice = await api.purchase.aiAdvice(
        session.accountId,
        session.storeId,
        session.token,
        {
          analysisDays: settings.analysisDays,
          coverageDays: settings.coverageDays,
          budget: settings.budget,
          language: lang,
          question: aiQuestion.trim() || undefined,
        },
      );
      setAiResult(advice);
    } catch (error) {
      show((error as Error).message, 'error');
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="max-w-7xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">{t('purchase.title')}</h1>
          <p className="mt-1 text-sm text-gray-500">{t('purchase.basedOn')}</p>
        </div>
        <button
          type="button"
          onClick={() => void handleExcel()}
          disabled={exporting || loading}
          className="w-fit rounded-xl bg-green-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-green-700 disabled:opacity-50"
        >
          {exporting ? t('common.loading') : `⬇ ${t('purchase.download')}`}
        </button>
      </div>

      <section className="rounded-2xl border border-indigo-100 bg-white p-4 shadow-sm sm:p-5">
        <div className="grid gap-4 md:grid-cols-[1fr_1fr_1.2fr_auto] md:items-end">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-gray-700">
              {t('purchase.analysisPeriod')}
            </span>
            <select
              value={analysisDays}
              onChange={event => setAnalysisDays(Number(event.target.value))}
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              <option value={30}>30 {t('purchase.days')}</option>
              <option value={90}>{t('purchase.months3')}</option>
              <option value={180}>{t('purchase.months6')}</option>
              <option value={365}>{t('purchase.year')}</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-gray-700">
              {t('purchase.stockFor')}
            </span>
            <select
              value={coverageDays}
              onChange={event => setCoverageDays(Number(event.target.value))}
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              {[1, 7, 14, 30].map(days => (
                <option key={days} value={days}>{days} {t('purchase.days')}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-gray-700">
              {t('purchase.budget')}, {t('common.currency')}
            </span>
            <input
              type="number"
              min="0"
              placeholder={t('purchase.unlimitedBudget')}
              value={budget}
              onChange={event => setBudget(event.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </label>

          <button
            type="button"
            onClick={calculatePlan}
            disabled={loading}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {t('purchase.calculate')}
          </button>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label={t('purchase.fullNeed')} value={money(result?.totalNeedCost ?? 0)} />
        <SummaryCard
          label={t('purchase.planCost')}
          value={money(totalCost)}
          valueClass={overBudget ? 'text-red-600' : 'text-indigo-700'}
        />
        <SummaryCard
          label={remaining === null ? t('purchase.budget') : remaining >= 0 ? t('purchase.remaining') : t('purchase.over')}
          value={remaining === null ? '∞' : money(Math.abs(remaining))}
          valueClass={remaining !== null && remaining < 0 ? 'text-red-600' : 'text-green-700'}
        />
        <SummaryCard
          label={t('purchase.inPlan')}
          value={`${result?.plannedProducts ?? 0} / ${result?.total ?? 0}`}
        />
      </section>

      <section className="overflow-hidden rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-indigo-50">
        <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 text-white">✦</span>
              <h2 className="font-semibold text-gray-900">{t('purchase.aiTitle')}</h2>
            </div>
            <p className="mt-2 text-sm text-gray-600">{t('purchase.aiDescription')}</p>
            <label className="mt-4 block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-gray-500">
                {t('purchase.aiQuestion')}
              </span>
              <input
                type="text"
                maxLength={500}
                value={aiQuestion}
                onChange={event => setAiQuestion(event.target.value)}
                placeholder={t('purchase.aiQuestionPlaceholder')}
                className="w-full rounded-xl border border-violet-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => void requestAiAdvice()}
            disabled={aiLoading || loading || !result}
            className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
          >
            {aiLoading ? t('common.loading') : `✦ ${t('purchase.aiButton')}`}
          </button>
        </div>

        {aiResult && (
          <div className="border-t border-violet-100 bg-white/80 px-4 py-4 sm:px-5">
            {aiResult.available && aiResult.advice ? (
              <>
                <div className="whitespace-pre-wrap text-sm leading-6 text-gray-700">{aiResult.advice}</div>
                <div className="mt-3 text-xs text-gray-400">{t('purchase.aiDisclaimer')}</div>
              </>
            ) : (
              <div className="text-sm text-amber-800">
                {aiResult.errorCode === 'NOT_CONFIGURED'
                  ? t('purchase.aiNotConfigured')
                  : aiResult.errorCode === 'QUOTA_EXCEEDED'
                    ? t('purchase.aiQuotaExceeded')
                  : aiResult.errorCode === 'DAILY_LIMIT_REACHED'
                    ? t('purchase.aiDailyLimit')
                  : aiResult.errorCode === 'RATE_LIMITED'
                    ? t('purchase.aiRateLimited')
                  : t('purchase.aiUnavailable')}
              </div>
            )}
          </div>
        )}
      </section>

      {Boolean(result?.missingPriceProducts) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          ⚠ {result?.missingPriceProducts} {t('purchase.missingPrices')}
        </div>
      )}

      {loading && !result ? (
        <div className="rounded-xl border border-gray-200 bg-white p-10 text-center text-gray-400">
          {t('common.loading')}
        </div>
      ) : (result?.total ?? 0) === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-12 text-center text-gray-400">
          <div className="mb-3 text-4xl">✅</div>
          <div className="font-medium text-gray-700">{t('purchase.allEnough')}</div>
          <div className="mt-1 text-sm">{t('purchase.noHistory')}</div>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-xl border border-gray-200 bg-white">
          {loading && (
            <div className="absolute inset-0 z-10 flex items-start justify-center bg-white/70 pt-16 text-sm text-gray-500 backdrop-blur-[1px]">
              {t('common.loading')}
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-5 py-4 text-left font-medium">{t('common.product')}</th>
                  <th className="px-4 py-4 text-right font-medium">{t('common.stock')}</th>
                  <th className="px-4 py-4 text-right font-medium">{t('purchase.salesHistory')}</th>
                  <th className="px-4 py-4 text-right font-medium">{t('purchase.avgDaily')}</th>
                  <th className="px-4 py-4 text-right font-medium">{t('purchase.daysLeft')}</th>
                  <th className="px-4 py-4 text-right font-medium">{t('purchase.recommended')}</th>
                  <th className="px-4 py-4 text-right font-medium">{t('purchase.buyQuantity')}</th>
                  <th className="px-5 py-4 text-right font-medium">{t('analytics.total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map(row => {
                  const buyQuantity = effectiveQuantity(row);
                  return (
                    <tr key={row.productId} className={`${PRIORITY_ROW[row.priority]} hover:brightness-[0.98]`}>
                      <td className="px-5 py-4">
                        <div className="font-medium text-gray-900">{row.name}</div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${PRIORITY_COLOR[row.priority]}`}>
                            {priorityLabel[row.priority]}
                          </span>
                          <span className="text-xs text-gray-500">{reasonLabel(row)}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-right font-semibold text-gray-700">
                        {qty(row.currentStock, row.unit.toLowerCase())}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums text-gray-600">
                        {qty(row.sold7, '')} / {qty(row.sold30, '')} / {qty(row.sold365, '')}
                      </td>
                      <td className="px-4 py-4 text-right text-gray-600">
                        {qty(row.avgDailyUsage, row.unit.toLowerCase())}
                        {row.trendPercent > 20 && (
                          <div className="mt-0.5 text-xs font-medium text-green-600">↑ {Math.round(row.trendPercent)}%</div>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right font-medium text-gray-700">
                        {row.daysRemaining === null ? '—' : row.daysRemaining < 1 ? '< 1' : Math.round(row.daysRemaining)}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="font-semibold text-gray-800">{qty(row.suggestedQty, row.unit.toLowerCase())}</div>
                        {settings.budget !== undefined && (
                          <div className="mt-0.5 text-xs text-indigo-600">
                            {t('purchase.systemSelected')}: {qty(row.plannedQty, row.unit.toLowerCase())}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <input
                          type="number"
                          min="0"
                          step={row.unit === 'PCS' ? '1' : '0.001'}
                          value={buyQuantity || ''}
                          onChange={event => updateQuantity(row, Number(event.target.value) || 0)}
                          className="w-24 rounded-lg border border-gray-300 bg-white px-3 py-2 text-right text-base outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                        />
                        {row.missingPurchasePrice && (
                          <div className="mt-1 text-xs text-amber-700">⚠ {t('common.price')}</div>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="font-semibold text-gray-900">
                          {buyQuantity > 0 ? money(buyQuantity * Number(row.purchasePrice)) : '—'}
                        </div>
                        <div className="mt-0.5 text-xs text-gray-400">{money(row.purchasePrice)}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col gap-3 border-t border-gray-100 bg-gray-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <span className="text-sm text-gray-500">
                {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, result?.total ?? 0)} / {result?.total}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentPage(page => Math.max(1, page - 1))}
                  disabled={safePage === 1 || loading}
                  className="rounded-lg px-3 py-1.5 text-gray-600 hover:bg-gray-200 disabled:opacity-30"
                >‹</button>
                <span className="min-w-20 text-center text-sm text-gray-600">{safePage} / {totalPages}</span>
                <button
                  type="button"
                  onClick={() => setCurrentPage(page => Math.min(totalPages, page + 1))}
                  disabled={safePage === totalPages || loading}
                  className="rounded-lg px-3 py-1.5 text-gray-600 hover:bg-gray-200 disabled:opacity-30"
                >›</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  valueClass = 'text-gray-900',
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-4 py-3.5">
      <div className="text-xs font-medium uppercase tracking-wider text-gray-400">{label}</div>
      <div className={`mt-1 text-xl font-bold ${valueClass}`}>{value}</div>
    </div>
  );
}
