'use client';

import { useState } from 'react';
import { useLang } from '@/components/providers/LangProvider';
import { api, ApiError } from '@/lib/api';
import { saveBuyerSession } from '@/lib/auth';
import type { BuyerSession } from '@/lib/types';

interface Props {
  onDone: (session: BuyerSession) => void;
  onClose: () => void;
}

/** Вход покупателя: телефон → код из SMS → имя, если он здесь впервые. */
export function BuyerAuthDialog({ onDone, onClose }: Props) {
  const { t } = useLang();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [newBuyer, setNewBuyer] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode() {
    setBusy(true);
    setError(null);
    try {
      const sent = await api.buyer.sendCode(phone.trim());
      setNewBuyer(sent.newBuyer);
      setDevCode(sent.devCode);
      // пока SMS-шлюз не подключён, код приходит в ответе — подставляем, чтобы можно было войти
      if (sent.devCode) setCode(sent.devCode);
      setStep('code');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('buyer.codeFailed'));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError(null);
    try {
      const session = await api.buyer.verifyCode({
        phone: phone.trim(),
        code: code.trim(),
        firstName: firstName.trim() || null,
        lastName: lastName.trim() || null,
      });
      saveBuyerSession(session);
      onDone(session);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('buyer.codeFailed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center">
      <div className="w-full max-w-md rounded-t-2xl bg-white p-5 sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">{t('buyer.signIn')}</h2>
            <p className="mt-0.5 text-sm text-gray-500">{t('buyer.signInHint')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-gray-500 active:bg-gray-100"
          >
            {t('shop.close')}
          </button>
        </div>

        {step === 'phone' ? (
          <div className="mt-4 space-y-3">
            <input
              value={phone}
              onChange={event => setPhone(event.target.value)}
              inputMode="tel"
              autoFocus
              placeholder="+998 90 123 45 67"
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void sendCode()}
              disabled={busy || phone.trim().length < 9}
              className="w-full rounded-xl bg-indigo-600 px-4 py-3.5 text-base font-semibold text-white active:bg-indigo-700 disabled:opacity-50"
            >
              {busy ? t('common.loading') : t('buyer.sendCode')}
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <input
              value={code}
              onChange={event => setCode(event.target.value)}
              inputMode="numeric"
              autoFocus
              placeholder={t('buyer.code')}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-center font-mono text-xl tracking-[0.3em] focus:border-indigo-500 focus:outline-none"
            />
            {devCode && (
              <p className="text-xs text-amber-600">{t('buyer.devCodeHint')}: {devCode}</p>
            )}
            {newBuyer && (
              <>
                <input
                  value={firstName}
                  onChange={event => setFirstName(event.target.value)}
                  placeholder={t('buyer.firstName')}
                  className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:border-indigo-500 focus:outline-none"
                />
                <input
                  value={lastName}
                  onChange={event => setLastName(event.target.value)}
                  placeholder={t('buyer.lastName')}
                  className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:border-indigo-500 focus:outline-none"
                />
              </>
            )}
            <button
              type="button"
              onClick={() => void verify()}
              disabled={busy || code.trim().length < 4 || (newBuyer && !firstName.trim())}
              className="w-full rounded-xl bg-indigo-600 px-4 py-3.5 text-base font-semibold text-white active:bg-indigo-700 disabled:opacity-50"
            >
              {busy ? t('common.loading') : t('buyer.confirm')}
            </button>
            <button
              type="button"
              onClick={() => { setStep('phone'); setCode(''); setError(null); }}
              className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-600 active:bg-gray-50"
            >
              {t('buyer.changePhone')}
            </button>
          </div>
        )}

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
}
