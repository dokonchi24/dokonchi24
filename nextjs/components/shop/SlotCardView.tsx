'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useLang } from '@/components/providers/LangProvider';
import { api } from '@/lib/api';
import type { BuyerSession, SlotCard, SlotCardType } from '@/lib/types';
import { money, soum } from '@/lib/utils';
import { BuyerAuthDialog } from '@/components/shop/BuyerAuthDialog';

/**
 * Слот: одно фиксированное место под поиском с одной карточкой про этого
 * человека прямо сейчас. Что показать — решает сервер (SlotService), витрина
 * только рисует присланное: правила будут меняться часто, и каждая правка
 * не должна требовать новой сборки фронта.
 *
 * Слот никогда не пустой. Пока карточка едет, на её месте стоит заглушка той
 * же высоты, а при ошибке запроса прежняя карточка остаётся на месте: пустое
 * место читается как поломка, а подпрыгивающая вёрстка — как мусор.
 */

const BOX = 'rounded-[14px] border p-4';

const TONE: Record<SlotCardType, { box: string; icon: string; title: string; action: string }> = {
  ACTIVE_ORDER: {
    box: 'border-indigo-200 bg-indigo-50',
    icon: 'bg-indigo-100 text-indigo-700',
    title: 'text-indigo-900',
    action: 'border-indigo-200 text-indigo-700',
  },
  DEBT_URGENT: {
    box: 'border-amber-200 bg-amber-100',
    icon: 'bg-amber-200 text-amber-800',
    title: 'text-amber-900',
    action: 'border-amber-200 text-amber-800',
  },
  DEBT: {
    box: 'border-amber-200 bg-amber-100',
    icon: 'bg-amber-200 text-amber-800',
    title: 'text-amber-900',
    action: 'border-amber-200 text-amber-800',
  },
  // Объявление магазина и персональное событие по товару сервер пока не
  // присылает — это точки расширения, оформление для них готово заранее.
  STORE_ANNOUNCEMENT: {
    box: 'border-gray-200 bg-white',
    icon: 'bg-gray-100 text-gray-600',
    title: 'text-gray-900',
    action: 'border-gray-200 text-indigo-600',
  },
  PERSONAL_PRODUCT: {
    box: 'border-gray-200 bg-white',
    icon: 'bg-gray-100 text-gray-600',
    title: 'text-gray-900',
    action: 'border-gray-200 text-indigo-600',
  },
  INVITE: {
    box: 'border-gray-200 bg-white',
    icon: 'bg-indigo-50 text-indigo-600',
    title: 'text-gray-900',
    action: 'border-gray-200 text-indigo-600',
  },
};

function SlotIcon({ type }: { type: SlotCardType }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (type === 'ACTIVE_ORDER') {
    return <svg {...common}><path d="M3 7h11v10H3z" /><path d="M14 10h4l3 3v4h-7" /><circle cx="7" cy="19" r="1.6" /><circle cx="17" cy="19" r="1.6" /></svg>;
  }
  if (type === 'DEBT' || type === 'DEBT_URGENT') {
    return <svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>;
  }
  if (type === 'STORE_ANNOUNCEMENT') {
    return <svg {...common}><path d="M4 9v6h3l6 4V5L7 9H4Z" /><path d="M17 9.5a4 4 0 0 1 0 5" /></svg>;
  }
  if (type === 'PERSONAL_PRODUCT') {
    return <svg {...common}><path d="M20 12v8H4v-8" /><path d="M2.5 7.5h19V12h-19z" /><path d="M12 7.5V20" /></svg>;
  }
  // приглашение показать код — штрихкод
  return <svg {...common}><path d="M4 6v12M8 6v12M12 6v12M16 6v12M20 6v12" /></svg>;
}

/** Карточка, пока ответ сервера ещё в пути: держит высоту, но ничего не утверждает. */
function SlotPlaceholder() {
  return (
    <div className={`${BOX} border-gray-200 bg-white`} aria-hidden="true">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 shrink-0 animate-pulse rounded-[10px] bg-gray-100" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-4 w-2/5 animate-pulse rounded bg-gray-200" />
          <div className="h-3 w-3/5 animate-pulse rounded bg-gray-100" />
        </div>
      </div>
    </div>
  );
}

interface Props {
  storeId: string;
  buyer: BuyerSession | null;
  onSignedIn: (session: BuyerSession) => void;
}

export function SlotCardView({ storeId, buyer, onSignedIn }: Props) {
  const { t, lang } = useLang();
  const [card, setCard] = useState<SlotCard | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    // гостю карточка не нужна: ниже рисуется приглашение войти, а прежняя
    // карточка остаётся в состоянии невидимой и обновится при следующем входе
    if (!buyer) return;
    let alive = true;
    const timer = window.setTimeout(() => {
      void api.publicShops.slot(storeId, buyer.token, lang)
        .then(next => { if (alive) setCard(next); })
        .catch(() => {
          // карточку не трогаем: прежний повод всё ещё вернее пустоты
        });
    }, 0);
    return () => { alive = false; window.clearTimeout(timer); };
  }, [storeId, buyer, lang]);

  // Гость: приглашение войти рисуется на месте, без запроса. Чужой слот гостю
  // не отдаётся вообще — сервер без токена покупателя отвечает 401.
  if (!buyer) {
    return (
      <>
        <button
          type="button"
          onClick={() => setAuthOpen(true)}
          className={`${BOX} ${TONE.INVITE.box} w-full text-left`}
        >
          <div className="flex items-start gap-3">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${TONE.INVITE.icon}`}>
              <SlotIcon type="INVITE" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-semibold leading-5 text-gray-900">{t('slot.guestTitle')}</div>
              <div className="mt-1 text-[13px] leading-[18px] text-gray-600">{t('slot.guestText')}</div>
            </div>
          </div>
          <div className={`mt-3 border-t pt-3 text-[13px] font-semibold leading-[18px] ${TONE.INVITE.action}`}>
            {t('slot.guestAction')} →
          </div>
        </button>

        {authOpen && (
          <BuyerAuthDialog
            onDone={session => { onSignedIn(session); setAuthOpen(false); }}
            onClose={() => setAuthOpen(false)}
          />
        )}
      </>
    );
  }

  if (!card) return <SlotPlaceholder />;

  const tone = TONE[card.type];
  const isDebt = card.type === 'DEBT' || card.type === 'DEBT_URGENT';

  /** Замер — обязательная часть слота: без него непонятно, работает ли он. */
  function markClicked() {
    if (!buyer || !card?.eventId) return;
    void api.publicShops.slotClick(storeId, buyer.token, card.eventId).catch(() => {
      // не доехавший замер не должен мешать человеку открыть карточку
    });
  }

  const body = (
    <>
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${tone.icon}`}>
          <SlotIcon type={card.type} />
        </span>
        <div className="min-w-0 flex-1">
          <div className={`text-[15px] font-semibold leading-5 ${tone.title}`}>{card.title}</div>
          <div className="mt-1 text-[13px] leading-[18px] text-gray-600">{card.text}</div>
        </div>
        {!isDebt && card.amount != null && (
          <span className="shrink-0 font-mono text-[15px] font-semibold leading-5 tabular-nums text-gray-900">
            {money(card.amount)}
          </span>
        )}
      </div>

      {isDebt && card.amount != null && (
        <div className="mt-3 text-[28px] font-semibold leading-8 tabular-nums text-amber-900">
          {soum(card.amount)}
        </div>
      )}

      {card.actionLabel && (
        <div className={`mt-3 border-t pt-3 text-[13px] font-semibold leading-[18px] ${tone.action}`}>
          {card.actionLabel} →
        </div>
      )}
    </>
  );

  if (!card.href) {
    return <div className={`${BOX} ${tone.box}`}>{body}</div>;
  }

  return (
    <Link href={card.href} onClick={markClicked} className={`${BOX} ${tone.box} block`}>
      {body}
    </Link>
  );
}
