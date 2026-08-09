'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useLang } from '@/components/providers/LangProvider';
import { getLandingCopy } from '@/lib/landing-copy';

/* Пул чеков для «живого принтера» — печатаются по кругу */
const RECEIPTS = [
  {
    no: '№ 04213', time: '09:42',
    prices: ['5 000', '7 500', '14 000'], total: '26 500',
  },
  {
    no: '№ 04214', time: '09:44',
    prices: ['4 500', '12 000'], total: '16 500',
  },
  {
    no: '№ 04215', time: '09:47',
    prices: ['13 000', '25 000', '9 000'], total: '47 000',
  },
];

/* Счётчик-барабан: каждая цифра — колонка 0-9, крутится к data-цифре через CSS */
function Odo({ value }: { value: string }) {
  return (
    <span className="odo" aria-label={value}>
      {value.split('').map((ch, i) =>
        /\d/.test(ch) ? (
          <span className="col" key={i} style={{ ['--d' as never]: ch }}>
            {Array.from({ length: 10 }, (_, d) => <span key={d}>{d}</span>)}
          </span>
        ) : (
          <span key={i}>{ch}</span>
        )
      )}
    </span>
  );
}

export function Hero() {
  const { lang } = useLang();
  const landingCopy = getLandingCopy(lang);
  const copy = landingCopy.hero;
  const [go, setGo] = useState(false);
  const [rIdx, setRIdx] = useState(0);
  const [step, setStep] = useState(0);
  const [tearing, setTearing] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setGo(true), 150);
    return () => clearTimeout(t);
  }, []);

  // Цикл печати чека: строки → пауза → отрыв → следующий чек
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const r = RECEIPTS[rIdx];
    const maxStep = r.prices.length + 4; // items + total + pay + barcode + thanks
    if (reduced) {
      const timer = window.setTimeout(() => setStep(maxStep), 0);
      return () => window.clearTimeout(timer);
    }

    if (step < maxStep) {
      const t = setTimeout(() => setStep(s => s + 1), step === 0 ? 900 : 560);
      return () => clearTimeout(t);
    }
    // всё напечатано: держим, отрываем, начинаем следующий
    const hold = setTimeout(() => setTearing(true), 2200);
    const next = setTimeout(() => {
      setTearing(false);
      setStep(0);
      setRIdx(i => (i + 1) % RECEIPTS.length);
    }, 2830);
    return () => { clearTimeout(hold); clearTimeout(next); };
  }, [step, rIdx]);

  const r = RECEIPTS[rIdx];
  const localizedReceipt = copy.receipts[rIdx];
  const n = r.prices.length;

  return (
    <header id="hero" className={go ? 'go' : ''}>
      <div className="in">
        {/* Левая колонка: текст */}
        <div>
          <div className="h-badge appear" style={{ transitionDelay: '.05s', opacity: go ? 1 : 0 }}>
            <span className="dot" /> {copy.badge}
          </div>
          <h1 className="disp">
            {copy.line1.map(word => <span className="w" key={word}>{word}&nbsp;</span>)}
            <br />
            <span className="w">{copy.line2Start}</span>{' '}
            <span className="stamp disp">{copy.accent}</span>{' '}
            <span className="w">{copy.line2End}</span>
          </h1>
          <p className="sub appear d1">{copy.subtitle}</p>
          <div className="hero-btns appear d2">
            <Link href="/register" className="btn solid">{copy.start}</Link>
            <a href="#try" className="btn paper">{copy.try}</a>
          </div>

          <div className="h-stats appear d3">
            <div className="st">
              <div className="n"><Odo value="200" />+</div>
              <div className="l">{copy.stats[0]}</div>
            </div>
            <div className="st">
              <div className="n"><Odo value="99.9" />%</div>
              <div className="l">{copy.stats[1]}</div>
            </div>
            <div className="st">
              <div className="n">&lt;&nbsp;<Odo value="5" />&nbsp;min</div>
              <div className="l">{copy.stats[2]}</div>
            </div>
            <div className="st">
              <div className="n"><Odo value="0" />&nbsp;{copy.receipt.currency}</div>
              <div className="l">{copy.stats[3]}</div>
            </div>
          </div>
        </div>

        {/* Правая колонка: живой чековый принтер */}
        <div className="printer appear d1" aria-hidden="true">
          <div className="stack2" />
          <div className="slot">
            <span className="t">Do&apos;konchi · {landingCopy.auto.tabs[0]} 01</span>
            <span className="lamp" />
          </div>
          <div className="paper-wrap">
            <div className={`receipt${tearing ? ' tearing' : ''}`}>
              <div className="rhead">
                <div className="nm">{localizedReceipt.store}</div>
                <div className="meta">{copy.receipt.check} {r.no} · {r.time}</div>
              </div>
              {localizedReceipt.items.map((name, i) => (
                <div key={`${rIdx}-${i}`} className={`ln${step > i ? ' prt' : ''}`}>
                  <span>{name}</span><span className="dots" /><b>{r.prices[i]}</b>
                </div>
              ))}
              <div className={`rtotal${step > n ? ' prt' : ''}`}>
                <span>{copy.receipt.total}</span><span className="sum">{r.total} {copy.receipt.currency}</span>
              </div>
              <div className={`rpay${step > n + 1 ? ' prt' : ''}`}>
                {copy.receipt.payment}: {localizedReceipt.payment} ✓
              </div>
              <div key={`bar-${rIdx}`} className={`rbar${step > n + 2 ? ' prt' : ''}`} />
              <div className={`rthanks${step > n + 3 ? ' prt' : ''}`}>* {copy.receipt.thanks} *</div>
            </div>
          </div>
          <div className="pay-chips">
            <span>{copy.receipt.cash} <b>✓</b></span>
            <span>{copy.receipt.card} <b>✓</b></span>
            <span>{copy.receipt.transfer} <b>✓</b></span>
          </div>
        </div>
      </div>
    </header>
  );
}
