'use client';

import { useRef, useState } from 'react';
import { money } from '@/lib/utils';
import { useLang } from '@/components/providers/LangProvider';
import { getLandingCopy } from '@/lib/landing-copy';

const PRODUCT_CONFIG = [
  { id: 'cola', p: 4500 },
  { id: 'non', p: 2500 },
  { id: 'sut', p: 7500 },
  { id: 'shakar', p: 9000 },
  { id: 'guruch', p: 13000 },
  { id: 'gosht', p: 65000 },
];

interface CartLine { id: string; qty: number }

export function TryKassa() {
  const { lang } = useLang();
  const copy = getLandingCopy(lang).tryKassa;
  const products = PRODUCT_CONFIG.map((product, index) => ({ ...product, n: copy.products[index] }));
  const [cart, setCart] = useState<CartLine[]>([]);
  const [flash, setFlash] = useState<string | null>(null);
  const [paid, setPaid] = useState<number | null>(null);
  const [stats, setStats] = useState({ checks: 0, sum: 0 });
  const [touched, setTouched] = useState(false);
  const [shake, setShake] = useState(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const total = cart.reduce((s, l) => {
    const pr = products.find(p => p.id === l.id)!;
    return s + pr.p * l.qty;
  }, 0);

  function add(id: string) {
    setTouched(true);
    setCart(prev => {
      const ex = prev.find(l => l.id === id);
      if (ex) return prev.map(l => l.id === id ? { ...l, qty: l.qty + 1 } : l);
      return [...prev, { id, qty: 1 }];
    });
    if (flashTimer.current) clearTimeout(flashTimer.current);
    setFlash(id);
    flashTimer.current = setTimeout(() => setFlash(null), 460);
  }

  function remove(id: string) {
    setCart(prev => prev.filter(l => l.id !== id));
  }

  function pay() {
    if (!cart.length) {
      setShake(true);
      setTimeout(() => setShake(false), 300);
      return;
    }
    const sum = total;
    setPaid(sum);
    setTimeout(() => {
      setPaid(null);
      setCart([]);
      setStats(s => ({ checks: s.checks + 1, sum: s.sum + sum }));
    }, 1800);
  }

  return (
    <section id="try" className="l-sec">
      <div className="l-in">
        <div className="eyebrow rv">{copy.eyebrow}</div>
        <h2 className="l-title disp rv">{copy.title}</h2>
        <p className="l-lead rv">{copy.lead}</p>

        <div className="frame rv">
          <div className="statbar">
            <span>{copy.today}</span>
            <span>{copy.checks}: <b>{stats.checks}</b></span>
            <span>{copy.revenue}: <b className="grn">{money(stats.sum)} {copy.currency}</b></span>
          </div>
          <div className="grid">
            {/* Товары */}
            <div className="tiles">
              {products.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  className={`p-tile${flash === p.id ? ' flash' : ''}${!touched && i === 0 ? ' hint' : ''}`}
                  onClick={() => add(p.id)}
                >
                  <div className="nm">{p.n}</div>
                  <div className="pr">{money(p.p)}</div>
                </button>
              ))}
            </div>

            {/* Корзина */}
            <div className={`cart${shake ? ' shake' : ''}`}>
              <div className="cap">{copy.cart}</div>
              {cart.length === 0 ? (
                <div className="empty">{copy.empty}<br />{copy.emptyHint}</div>
              ) : (
                <div>
                  {cart.map(l => {
                    const pr = products.find(p => p.id === l.id)!;
                    return (
                      <div className="c-row" key={l.id}>
                        <div>
                          <div className="n">{pr.n}</div>
                          <div className="q">× {l.qty}</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span className="s">{money(pr.p * l.qty)}</span>
                          <button type="button" className="x" onClick={() => remove(l.id)} aria-label={copy.remove}>×</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="totrow">
                <div className="t">
                  <span>{copy.total}</span>
                  <b key={total} className={total > 0 ? 'pop' : ''}>{money(total)} {copy.currency}</b>
                </div>
                <button type="button" className="paybtn mag" onClick={pay}>{copy.pay}</button>
              </div>

              {paid !== null && (
                <div className="paid">
                  <div className="ok">✓</div>
                  <div className="t1">{copy.paid}</div>
                  <div className="t2">{money(paid)} {copy.currency}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
