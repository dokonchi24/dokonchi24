'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { useNotice } from '@/components/layout/Notice';
import { api } from '@/lib/api';
import type {
  AssistantChatResponse,
  AssistantHistoryMessage,
  AssistantUsageStatus,
} from '@/lib/types';

interface ChatMessage extends AssistantHistoryMessage {
  id: number;
  mode?: 'FAST' | 'DEEP' | null;
}

export default function AssistantPage() {
  const { session } = useAuth();
  const { lang, t } = useLang();
  const { show } = useNotice();
  const [status, setStatus] = useState<AssistantUsageStatus | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [analysisDays, setAnalysisDays] = useState(30);
  const [coverageDays, setCoverageDays] = useState(7);
  const [budget, setBudget] = useState('');
  const [detailed, setDetailed] = useState(false);
  const nextId = useRef(1);
  const endRef = useRef<HTMLDivElement | null>(null);
  const allowed = session?.role === 'OWNER' || session?.role === 'MANAGER';

  useEffect(() => {
    if (!session?.accountId || !session.storeId || !allowed) return;
    let active = true;
    api.assistant.status(session.accountId, session.storeId, session.token)
      .then(value => {
        if (active) setStatus(value);
      })
      .catch(error => show((error as Error).message, 'error'));
    return () => { active = false; };
  }, [allowed, session, show]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, loading]);

  const quickQuestions = [
    t('assistant.quickToday'),
    t('assistant.quickProfit'),
    t('assistant.quickPurchase'),
    t('assistant.quickStock'),
  ];

  function errorMessage(result: AssistantChatResponse) {
    switch (result.errorCode) {
      case 'NOT_CONFIGURED': return t('assistant.notConfigured');
      case 'QUOTA_EXCEEDED': return t('assistant.quotaExceeded');
      case 'DAILY_LIMIT_REACHED': return t('assistant.dailyLimitReached');
      case 'RATE_LIMITED': return t('assistant.rateLimited');
      default: return t('assistant.unavailable');
    }
  }

  async function send(text = message) {
    const clean = text.trim();
    if (!clean || loading || !session?.accountId || !session.storeId || !allowed) return;
    const parsedBudget = budget.trim() === '' ? undefined : Number(budget);
    if (parsedBudget !== undefined && (!Number.isFinite(parsedBudget) || parsedBudget < 0)) {
      show(t('assistant.invalidBudget'), 'warning');
      return;
    }

    const history: AssistantHistoryMessage[] = messages.slice(-8).map(item => ({
      role: item.role,
      content: item.content,
    }));
    const userMessage: ChatMessage = { id: nextId.current++, role: 'USER', content: clean };
    setMessages(previous => [...previous, userMessage]);
    setMessage('');
    setLoading(true);

    try {
      const result = await api.assistant.chat(session.accountId, session.storeId, session.token, {
        message: clean,
        history,
        language: lang,
        analysisDays,
        coverageDays,
        budget: parsedBudget,
        detailed,
      });
      setStatus(result.usage);
      setMessages(previous => [...previous, {
        id: nextId.current++,
        role: 'ASSISTANT',
        content: result.available && result.answer ? result.answer : errorMessage(result),
        mode: result.mode,
      }]);
    } catch (error) {
      show((error as Error).message, 'error');
      setMessages(previous => [...previous, {
        id: nextId.current++,
        role: 'ASSISTANT',
        content: t('assistant.unavailable'),
      }]);
    } finally {
      setLoading(false);
    }
  }

  if (!allowed) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
          <h1 className="text-lg font-semibold">{t('assistant.title')}</h1>
          <p className="mt-2 text-sm">{t('assistant.ownerOnly')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col p-3 sm:p-5 lg:p-7">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4">
        <header className="rounded-2xl bg-gradient-to-r from-indigo-950 via-indigo-900 to-violet-900 p-5 text-white shadow-sm sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-indigo-200">
                <span>✦</span> {t('assistant.badge')}
              </div>
              <h1 className="text-2xl font-bold sm:text-3xl">{t('assistant.title')}</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-indigo-100">{t('assistant.subtitle')}</p>
            </div>
            {status && (
              <div className="min-w-48 rounded-xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                <div className="text-xs text-indigo-200">{t('assistant.usageToday')}</div>
                <div className="mt-1 text-lg font-semibold">{status.usedToday} / {status.dailyLimit}</div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-all"
                    style={{ width: `${Math.min(100, (status.usedToday / status.dailyLimit) * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </header>

        <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
          <section className="flex min-h-[560px] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              {messages.length === 0 && (
                <div className="mx-auto max-w-2xl py-8 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-2xl text-violet-700">✦</div>
                  <h2 className="mt-4 text-lg font-semibold text-gray-900">{t('assistant.welcome')}</h2>
                  <p className="mt-2 text-sm leading-6 text-gray-500">{t('assistant.welcomeText')}</p>
                  <div className="mt-6 grid gap-2 sm:grid-cols-2">
                    {quickQuestions.map(question => (
                      <button
                        key={question}
                        type="button"
                        onClick={() => void send(question)}
                        disabled={loading || status?.remainingToday === 0 || status?.configured === false}
                        className="rounded-xl border border-gray-200 px-4 py-3 text-left text-sm text-gray-700 transition-colors hover:border-violet-300 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {question}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map(item => (
                <div key={item.id} className={`flex ${item.role === 'USER' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 sm:max-w-[78%] ${
                    item.role === 'USER'
                      ? 'rounded-br-md bg-indigo-600 text-white'
                      : 'rounded-bl-md border border-gray-200 bg-gray-50 text-gray-800'
                  }`}>
                    {item.role === 'ASSISTANT' && (
                      <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-violet-600">
                        ✦ {t('assistant.name')}
                        {item.mode && (
                          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[9px]">
                            {item.mode === 'DEEP' ? t('assistant.deep') : t('assistant.fast')}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="whitespace-pre-wrap">{item.content}</div>
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl rounded-bl-md border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-500">
                    <span className="mr-2 text-violet-600">✦</span>{t('assistant.thinking')}
                  </div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            <div className="border-t border-gray-200 bg-white p-3 sm:p-4">
              {status?.configured === false && (
                <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  {t('assistant.notConfigured')}
                </div>
              )}
              <div className="flex items-end gap-2">
                <textarea
                  value={message}
                  onChange={event => setMessage(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      void send();
                    }
                  }}
                  maxLength={1000}
                  rows={2}
                  placeholder={t('assistant.placeholder')}
                  disabled={loading || status?.remainingToday === 0 || status?.configured === false}
                  className="min-h-[52px] flex-1 resize-none rounded-xl border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 disabled:bg-gray-50"
                />
                <button
                  type="button"
                  onClick={() => void send()}
                  disabled={!message.trim() || loading || status?.remainingToday === 0 || status?.configured === false}
                  aria-label={t('assistant.send')}
                  className="flex h-[52px] w-[52px] flex-shrink-0 items-center justify-center rounded-xl bg-violet-600 text-xl text-white transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ↑
                </button>
              </div>
              <div className="mt-2 text-center text-[11px] text-gray-400">{t('assistant.disclaimer')}</div>
            </div>
          </section>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-semibold text-gray-900">{t('assistant.purchaseSettings')}</h2>
              <p className="mt-1 text-xs leading-5 text-gray-500">{t('assistant.purchaseSettingsHint')}</p>
              <label className="mt-4 block">
                <span className="mb-1 block text-xs font-medium text-gray-600">{t('assistant.analysisPeriod')}</span>
                <select
                  value={analysisDays}
                  onChange={event => setAnalysisDays(Number(event.target.value))}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value={30}>30 {t('assistant.days')}</option>
                  <option value={90}>{t('purchase.months3')}</option>
                  <option value={180}>{t('purchase.months6')}</option>
                  <option value={365}>{t('purchase.year')}</option>
                </select>
              </label>
              <label className="mt-3 block">
                <span className="mb-1 block text-xs font-medium text-gray-600">{t('assistant.stockFor')}</span>
                <select
                  value={coverageDays}
                  onChange={event => setCoverageDays(Number(event.target.value))}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  <option value={7}>7 {t('assistant.days')}</option>
                  <option value={14}>14 {t('assistant.days')}</option>
                  <option value={30}>30 {t('assistant.days')}</option>
                </select>
              </label>
              <label className="mt-3 block">
                <span className="mb-1 block text-xs font-medium text-gray-600">{t('purchase.budget')}</span>
                <input
                  type="number"
                  min="0"
                  value={budget}
                  onChange={event => setBudget(event.target.value)}
                  placeholder={t('assistant.noBudget')}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="rounded-2xl border border-violet-200 bg-violet-50 p-4">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={detailed}
                  onChange={event => setDetailed(event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-violet-300 text-violet-600"
                />
                <span>
                  <span className="block text-sm font-semibold text-violet-950">{t('assistant.detailed')}</span>
                  <span className="mt-1 block text-xs leading-5 text-violet-700">{t('assistant.detailedHint')}</span>
                </span>
              </label>
            </div>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                disabled={loading}
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                {t('assistant.newChat')}
              </button>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
