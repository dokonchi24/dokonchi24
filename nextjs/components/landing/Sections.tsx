'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLang } from '@/components/providers/LangProvider';
import { getLandingCopy } from '@/lib/landing-copy';

/* ============ данные ============ */

const FEED = [
  ['CHILONZOR', '+45 000', '09:42'],
  ['YUNUSOBOD', '+16 500', '09:44'],
  ['SERGELI', '+47 000', '09:47'],
  ['OLMAZOR', '+8 500', '09:48'],
  ['MIROBOD', '+120 000', '09:51'],
  ['BEKTEMIR', '+23 000', '09:53'],
];

const FEATURES = [
  {
    icon: (
      <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/>
        <path d="M16 10a4 4 0 0 1-8 0"/>
      </svg>
    ),
    title: 'Tez kassa',
    desc: 'Shtrixkod yoki qidirish. Naqd, karta, o\'tkazma. Chegirma va qaytarish — bir teginishda.',
  },
  {
    icon: (
      <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/>
        <polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>
      </svg>
    ),
    title: 'Inventar',
    desc: 'Tovarlar, narxlar, shtrixkodlar. Excel orqali yuzlab mahsulotni bir zumda yuklang.',
  },
  {
    icon: (
      <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
        <line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>
      </svg>
    ),
    title: 'Tahlil va hisobot',
    desc: '30 kunlik grafik, tushum/foyda trendi, top tovarlar, to\'lov usullari taqsimoti.',
  },
  {
    icon: (
      <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
        <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
      </svg>
    ),
    title: 'Xodimlar',
    desc: 'Egasi, admin, kassir, buxgalter — har biriga alohida ruxsat va ko\'rish darajasi.',
  },
  {
    icon: (
      <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/>
        <line x1="12" y1="17" x2="12" y2="21"/>
      </svg>
    ),
    title: 'Ko\'p filial',
    desc: 'Bir akkaunt ostida cheksiz do\'konlar. Har biri uchun alohida hisobot va inventar.',
  },
  {
    icon: (
      <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/>
        <polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/>
        <line x1="16" y1="17" x2="8" y2="17"/>
      </svg>
    ),
    title: 'Excel import/eksport',
    desc: 'Tovarlarni Excel dan yuklang. Zakup ro\'yxatini, hisobotni yuklab oling.',
  },
];

const ENGINES = [
  {
    code: 'ENG-01',
    live: true,
    title: "Oziq-ovqat do'koni",
    sub: 'Retail dvigatel',
    icon: (
      <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
      </svg>
    ),
    feats: ['Shtrixkod skaner va tez kassa', "Vazn bilan sotish (kg, gr, litr)", 'Kam qoldiq ogohlantirishi'],
  },
  {
    code: 'ENG-02',
    live: false,
    title: 'Kofeynya',
    sub: 'HoReCa dvigatel',
    icon: (
      <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/>
        <line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/>
      </svg>
    ),
    feats: ['Menyu va modifikatorlar', "Shu yerda / olib ketish", 'Retsept kalkulyatsiyasi'],
  },
  {
    code: 'ENG-03',
    live: false,
    title: 'Avto-ehtiyot qismlar',
    sub: 'Auto dvigatel',
    icon: (
      <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
      </svg>
    ),
    feats: ['Artikul va kross-nomerlar', 'Mashina modeli bo\'yicha qidiruv', 'Katta katalog importi'],
  },
  {
    code: 'ENG-04',
    live: false,
    title: "Kitob do'koni",
    sub: 'Books dvigatel',
    icon: (
      <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
      </svg>
    ),
    feats: ['ISBN skaner', 'Muallif va janr katalogi', 'Buyurtma va rezerv'],
  },
];

/* ============ секции ============ */

/** LED-бегущая строка продаж (кассовое табло) */
export function SalesTicker() {
  const { lang } = useLang();
  const { currency } = getLandingCopy(lang);
  const items = [...FEED, ...FEED];
  return (
    <div className="led" aria-hidden="true">
      <div className="run">
        {[...items, ...items].map(([store, sum, time], i) => (
          <span key={i}>{store} <b>{sum}</b> <i>{currency} · {time}</i></span>
        ))}
      </div>
    </div>
  );
}

export function TearSep() {
  return <hr className="tear-sep" aria-hidden="true" />;
}

export function Features() {
  const { lang } = useLang();
  const copy = getLandingCopy(lang).features;
  return (
    <section id="features" className="l-sec">
      <div className="l-in">
        <div className="eyebrow rv">{copy.eyebrow}</div>
        <h2 className="l-title disp rv">{copy.title}</h2>
        <p className="l-lead rv" style={{ marginBottom: 52 }}>{copy.lead}</p>
        <div className="features-grid">
          {copy.items.map((f, i) => (
            <div key={f.title} className="feature-card rv" style={{ transitionDelay: `${(i % 3) * 0.1}s` }}>
              <div className="no mono">
                <span>{String(i + 1).padStart(2, '0')}</span>
                <span className="bc" />
              </div>
              <div className="ic">{FEATURES[i].icon}</div>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** 4 движка платформы: продуктовый (live) + кофейня, автозапчасти, книжный (coming soon) */
export function Engines() {
  const { lang } = useLang();
  const copy = getLandingCopy(lang).engines;
  return (
    <section id="engines" className="l-sec">
      <div className="l-in">
        <div className="eyebrow rv">{copy.eyebrow}</div>
        <h2 className="l-title disp rv">{copy.title}</h2>
        <p className="l-lead rv">{copy.lead}</p>
        <div className="eng-grid">
          {copy.items.map((item, i) => {
            const engine = ENGINES[i];
            return (
            <div key={engine.code} className={`eng-card ${engine.live ? 'live' : 'soon'} rv`} style={{ transitionDelay: `${i * 0.1}s` }}>
              <div className="code">
                <span>{engine.code}</span>
                {engine.live
                  ? <span className="eng-badge lv">{copy.live}</span>
                  : <span className="eng-badge cs">{copy.soon}</span>}
              </div>
              <div className="ic">{engine.icon}</div>
              <h3>{item.title}</h3>
              <div className="sub">{item.sub}</div>
              <ul>
                {item.feats.map(f => <li key={f}>{f}</li>)}
              </ul>
              <div className="eng-status">
                {engine.live
                  ? <><span className="dot" /> v1.0 · {copy.online}</>
                  : <>{copy.developing} <span className="bar" /></>}
              </div>
            </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function Testimonials() {
  const { lang } = useLang();
  const copy = getLandingCopy(lang).testimonials;
  return (
    <section id="reviews" className="l-sec">
      <div className="l-in">
        <div className="eyebrow rv">{copy.eyebrow}</div>
        <h2 className="l-title disp rv">{copy.title}</h2>
        <p className="l-lead rv">{copy.lead}</p>
        <div className="t-grid">
          {copy.items.map((t, i) => (
            <div key={t.name} className={`t-receipt r${i + 1} rv`} style={{ transitionDelay: `${i * 0.12}s` }}>
              <div className="th">{copy.receipt} #{i + 101}</div>
              <div className="stars">★★★★★</div>
              <p className="q">&ldquo;{t.text}&rdquo;</p>
              <div className="who">
                <b>{t.name}</b>
                <span>{t.store}</span>
              </div>
              <div className="bc" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Pricing() {
  const { lang } = useLang();
  const copy = getLandingCopy(lang).pricing;
  return (
    <section id="pricing" className="l-sec">
      <div className="l-in">
        <div className="eyebrow rv">{copy.eyebrow}</div>
        <h2 className="l-title disp rv">{copy.title}</h2>
        <p className="l-lead rv">{copy.lead}</p>
        <div className="pricing-grid">

          <div className="price-receipt rv">
            <div className="ph">
              <span className="k">{copy.plan} · {copy.free}</span>
            </div>
            <div className="amount">
              <span className="v">0</span>
              <span className="u">{copy.perMonth}</span>
            </div>
            <p className="desc">{copy.freeDesc}</p>
            <ul>
              {copy.freeItems.map(item => (
                <li key={item}>{item}<span className="dots" /><span className="ok">✓</span></li>
              ))}
            </ul>
            <Link href="/register" className="cta ghost">{copy.freeCta}</Link>
          </div>

          <div className="price-receipt pro rv" style={{ transitionDelay: '.12s' }}>
            <div className="ph">
              <span className="k">{copy.plan} · {copy.pro}</span>
              <span className="tag">{copy.popular}</span>
            </div>
            <div className="amount">
              <span className="v">99&nbsp;000</span>
              <span className="u">{copy.perMonth}</span>
            </div>
            <p className="desc">{copy.proDesc}</p>
            <ul>
              {copy.proItems.map(item => (
                <li key={item}>{item}<span className="dots" /><span className="ok">✓</span></li>
              ))}
            </ul>
            <Link href="/register" className="cta solid">{copy.proCta}</Link>
          </div>

        </div>
      </div>
    </section>
  );
}

export function Faq() {
  const { lang } = useLang();
  const copy = getLandingCopy(lang).faq;
  const [open, setOpen] = useState<number | null>(null);
  return (
    <section id="faq" className="l-sec">
      <div className="l-in">
        <div className="eyebrow rv">{copy.eyebrow}</div>
        <h2 className="l-title disp rv">{copy.title}</h2>
        <div id="faq-list" className="rv">
          {copy.items.map((f, i) => (
            <div key={f.q} className={`faq-item${open === i ? ' open' : ''}`}>
              <button type="button" className="faq-q" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
                {f.q}
                <span className="pl">+</span>
              </button>
              <div className="faq-a">
                <div><p>{f.a}</p></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Cta() {
  const { lang } = useLang();
  const copy = getLandingCopy(lang).cta;
  const line = copy.ticker;
  return (
    <section id="cta" className="l-sec">
      <div className="panel rv" aria-hidden="true">
        <div className="run">
          {[0, 1, 2, 3].map(i => <span key={i}>{line}</span>)}
        </div>
      </div>
      <div style={{ maxWidth: 600, margin: '0 auto', position: 'relative' }}>
        <h2 className="disp rv" style={{ transitionDelay: '.08s' }}>{copy.title}</h2>
        <p className="rv" style={{ transitionDelay: '.14s' }}>{copy.text}</p>
        <Link href="/register" className="btn white rv" style={{ transitionDelay: '.2s' }}>
          {copy.button}
        </Link>
      </div>
    </section>
  );
}

export function Footer() {
  const { lang } = useLang();
  const copy = getLandingCopy(lang).footer;
  return (
    <footer className="l-footer">
      <div className="in">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 28, height: 28, borderRadius: 7, background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 800, fontSize: 13 }}>P</div>
          <span style={{ fontWeight: 700, fontSize: 15, color: '#fff' }}>Do&apos;konchi 24</span>
        </div>
        <div className="cr">© 2026 DO&apos;KONCHI 24 · {copy.location}</div>
        <div style={{ display: 'flex', gap: 20 }}>
          {[['#features', copy.features], ['#pricing', copy.pricing], ['#faq', copy.faq], ['/login', copy.login]].map(([href, label]) => (
            <a key={href} href={href}>{label}</a>
          ))}
        </div>
      </div>
    </footer>
  );
}
