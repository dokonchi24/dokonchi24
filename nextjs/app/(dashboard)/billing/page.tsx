'use client';

import { useAuth } from '@/components/providers/AuthProvider';
import { useLang } from '@/components/providers/LangProvider';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { getLandingCopy } from '@/lib/landing-copy';
import { daysUntil, formatDateOnly } from '@/lib/utils';

export default function BillingPage() {
  const { session } = useAuth();
  const { t, lang } = useLang();
  const pricing = getLandingCopy(lang).pricing;
  const currentPlan = session?.plan ?? 'FREE';
  const paidUntil = currentPlan === 'PRO' ? session?.paidUntil : null;

  const plans = [
    {
      key: 'FREE', name: 'billing.free' as const, price: '0', currency: t('common.currency'),
      features: pricing.freeItems.map(text => ({ icon: '✓', text, disabled: false })),
    },
    {
      key: 'PRO', name: 'billing.pro' as const, price: '99 000', currency: pricing.perMonth,
      features: pricing.proItems.map(text => ({ icon: '✓', text, disabled: false })),
    },
  ];

  function handleUpgrade() {
    alert(t('billing.soonMessage'));
  }

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-semibold text-gray-900">{t('billing.title')}</h1>
        <Badge variant={currentPlan === 'PRO' ? 'warning' : 'default'}>
          {t('billing.currentPlan')}: {currentPlan}
        </Badge>
      </div>

      {paidUntil && (
        <div className="max-w-3xl rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700">
          {{ uz: 'To‘langan muddat', ru: 'Оплачено до', en: 'Paid until' }[lang]}:{' '}
          <b>{formatDateOnly(paidUntil)}</b>
          <span className="ml-2 text-gray-400">
            {daysUntil(paidUntil) < 0
              ? { uz: 'muddat tugagan', ru: 'срок истёк', en: 'expired' }[lang]
              : { uz: `${daysUntil(paidUntil)} kun qoldi`, ru: `осталось дней: ${daysUntil(paidUntil)}`, en: `${daysUntil(paidUntil)} days left` }[lang]}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl">
        {plans.map(plan => {
          const isCurrent = plan.key === currentPlan;
          return (
            <div
              key={plan.key}
              className={`rounded-2xl border p-8 ${isCurrent ? 'border-indigo-500 ring-1 ring-indigo-300' : 'border-gray-200'}`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="text-lg font-semibold text-gray-900">{t(plan.name as Parameters<typeof t>[0])}</div>
                {isCurrent && <Badge variant="blue">{t('billing.currentPlan')}</Badge>}
              </div>
              <div className="text-3xl font-bold text-gray-900 mb-1">
                {plan.price} <span className="text-sm font-normal text-gray-400">{plan.currency}</span>
              </div>

              <ul className="mt-6 space-y-2 mb-8">
                {plan.features.map(f => (
                  <li key={f.text} className={`flex items-center gap-2 text-sm ${f.disabled ? 'text-gray-400' : 'text-gray-700'}`}>
                    <span className={f.disabled ? 'text-gray-300' : 'text-green-500'}>{f.icon}</span>
                    {f.text}
                  </li>
                ))}
              </ul>

              {isCurrent ? (
                <div className="text-sm text-gray-400 text-center py-2">{t('billing.currentPlan')}</div>
              ) : plan.key === 'PRO' ? (
                <Button onClick={handleUpgrade} className="w-full" size="lg">
                  {t('billing.upgrade')} →
                </Button>
              ) : (
                <div className="text-sm text-gray-400 text-center py-2">{t('billing.free')}</div>
              )}
            </div>
          );
        })}
      </div>

      <div className="max-w-3xl bg-indigo-50 border border-indigo-200 rounded-xl p-4 text-sm text-indigo-700">
        <b>{t('billing.benefitsTitle')}</b> {t('billing.benefitsText')}
      </div>
    </div>
  );
}
