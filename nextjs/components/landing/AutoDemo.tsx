'use client';

import { useLang } from '@/components/providers/LangProvider';
import { getLandingCopy } from '@/lib/landing-copy';

// Автоматический 18-секундный тур по системе (касса → аналитика → инвентарь).
// CSS-keyframes живут в landing-css.ts (dp1..ti3, cpos-*, bg1-7 и т.д.).
export function AutoDemo() {
  const { lang } = useLang();
  const copy = getLandingCopy(lang).auto;

  return (
    <section id="demo" className="l-sec">
      <div style={{ maxWidth: 960, margin: '0 auto' }}>
        <div className="eyebrow rv">{copy.eyebrow}</div>
        <h2 className="l-title disp rv">{copy.title}</h2>
        <p className="l-lead rv" style={{ marginBottom: 48 }}>{copy.lead}</p>

        <div className="demo-frame rv">
          {/* Browser bar */}
          <div style={{ background: '#f1f5f9', borderBottom: '1px solid #e2e8f0', padding: '11px 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              {['#ef4444', '#fbbf24', '#4ade80'].map(c => <div key={c} style={{ width: 10, height: 10, borderRadius: '50%', background: c, opacity: 0.8 }} />)}
            </div>
            <div style={{ flex: 1, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 6, padding: '4px 12px', fontSize: 13, color: '#94a3b8', marginLeft: 8 }}>
              dokonchi24.uz
            </div>
          </div>

          {/* Animated panels container */}
          <div style={{ position: 'relative', height: 360, overflow: 'hidden' }}>

            {/* Cursor */}
            <div style={{ position: 'absolute', zIndex: 20, pointerEvents: 'none', marginLeft: -7, marginTop: -7, animation: 'cpos-l 18s linear infinite, cpos-t 18s linear infinite, cvis 18s linear infinite' }}>
              <div style={{ width: 14, height: 14, borderRadius: '50%', background: 'white', border: '2.5px solid #6366f1', boxShadow: '0 2px 10px rgba(99,102,241,0.4)', animation: 'cclk 18s linear infinite' }} />
            </div>

            {/* ─ Panel 1: Kassa ─ */}
            <div className="demo-panel demo-inner" style={{ animation: 'dp1 18s linear infinite', display: 'grid', gridTemplateColumns: '1fr 258px' }}>
              <div style={{ padding: 18, borderRight: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', borderRadius: 8, padding: '8px 12px', marginBottom: 14, border: '1px solid #e2e8f0' }}>
                  <svg width="13" height="13" fill="none" stroke="#94a3b8" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                  <span style={{ fontSize: 13, color: '#94a3b8' }}>{copy.search}</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {([
                    { n: copy.products[0], p: '4 500', a: 'ph1' },
                    { n: copy.products[1], p: '65 000', a: 'ph2' },
                    { n: copy.products[2], p: '2 500', a: 'ph3' },
                    { n: copy.products[3], p: '7 500', a: null },
                    { n: copy.products[4], p: '9 000', a: null },
                    { n: copy.products[5], p: '13 000', a: null },
                  ] as { n: string; p: string; a: string | null }[]).map(item => (
                    <div key={item.n} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8, padding: 10, ...(item.a ? { animation: `${item.a} 18s linear infinite` } : {}) }}>
                      <div style={{ fontSize: 12, color: '#475569', marginBottom: 4 }}>{item.n}</div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#6366f1' }}>{item.p}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ background: '#fafbff', padding: 16, display: 'flex', flexDirection: 'column', position: 'relative', height: 360 }}>
                <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 10 }}>{copy.cart}</div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #e2e8f0', animation: 'cr1 18s linear infinite' }}>
                    <div><div style={{ fontSize: 13, color: '#0f172a', fontWeight: 500 }}>{copy.products[0]}</div><div style={{ fontSize: 11, color: '#94a3b8' }}>× 2</div></div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#475569' }}>9 000</div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #e2e8f0', animation: 'cr2 18s linear infinite' }}>
                    <div><div style={{ fontSize: 13, color: '#0f172a', fontWeight: 500 }}>{copy.products[1]}</div><div style={{ fontSize: 11, color: '#94a3b8' }}>× 1</div></div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#475569' }}>65 000</div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #e2e8f0', animation: 'cr3 18s linear infinite' }}>
                    <div><div style={{ fontSize: 13, color: '#0f172a', fontWeight: 500 }}>{copy.products[2]}</div><div style={{ fontSize: 11, color: '#94a3b8' }}>× 3</div></div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#475569' }}>7 500</div>
                  </div>
                </div>
                <div style={{ marginTop: 'auto', animation: 'ctot 18s linear infinite' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0' }}>
                    <span style={{ fontSize: 13, color: '#64748b' }}>{copy.total}</span>
                    <span style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>81 500 {copy.currency}</span>
                  </div>
                  <div style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', borderRadius: 8, padding: 11, textAlign: 'center', fontSize: 14, fontWeight: 700, color: 'white' }}>
                    {copy.pay}
                  </div>
                </div>
                <div style={{ position: 'absolute', inset: 0, background: 'rgba(240,253,244,0.97)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', animation: 'cpay 18s linear infinite' }}>
                  <div style={{ width: 52, height: 52, borderRadius: '50%', background: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: 24, marginBottom: 12 }}>✓</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#166534' }}>{copy.paid}</div>
                  <div style={{ fontSize: 13, color: '#4ade80', marginTop: 4, fontWeight: 600 }}>81 500 {copy.currency}</div>
                </div>
              </div>
            </div>

            {/* ─ Panel 2: Tahlil ─ */}
            <div className="demo-panel" style={{ animation: 'dp2 18s linear infinite', padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>{copy.report}</div>
                <div style={{ fontSize: 12, color: '#94a3b8' }}>{copy.date}</div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 24 }}>
                {[{ l: copy.metrics[0], v: '1 250 000', c: '#6366f1' }, { l: copy.metrics[1], v: '380 000', c: '#f59e0b' }, { l: copy.metrics[2], v: '870 000', c: '#16a34a' }].map(s => (
                  <div key={s.l} style={{ background: '#f8fafc', borderRadius: 10, padding: '14px 16px', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 6 }}>{s.l}</div>
                    <div style={{ fontSize: 15, fontWeight: 800, color: s.c }}>{s.v}</div>
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 10, fontWeight: 600 }}>{copy.weekly}</div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', height: 110 }}>
                {[
                  { d: copy.days[0], h: '60%', a: 'bg1' }, { d: copy.days[1], h: '45%', a: 'bg2' }, { d: copy.days[2], h: '78%', a: 'bg3' },
                  { d: copy.days[3], h: '52%', a: 'bg4' }, { d: copy.days[4], h: '88%', a: 'bg5' }, { d: copy.days[5], h: '70%', a: 'bg6' }, { d: copy.days[6], h: '100%', a: 'bg7' },
                ].map(b => (
                  <div key={b.d} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
                    <div style={{ width: '100%', height: b.h, background: 'linear-gradient(180deg, #818cf8, #6366f1)', borderRadius: '4px 4px 0 0', transformOrigin: 'bottom', animation: `${b.a} 18s linear infinite` }} />
                    <div style={{ fontSize: 11, color: '#94a3b8' }}>{b.d}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* ─ Panel 3: Inventar ─ */}
            <div className="demo-panel" style={{ animation: 'dp3 18s linear infinite', padding: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#0f172a' }}>{copy.inventory}</div>
                <div style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', color: 'white', fontSize: 12, padding: '4px 12px', borderRadius: 6, fontWeight: 600 }}>{copy.add}</div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1.3fr', gap: 12, padding: '6px 0', borderBottom: '2px solid #f1f5f9', fontSize: 11, color: '#94a3b8', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                {copy.columns.map(column => <span key={column}>{column}</span>)}
              </div>
              {([
                { n: copy.products[0], q: `48 ${copy.pieces}`, p: '4 500', s: copy.good, sc: '#16a34a', sb: '#f0fdf4', a: 'ir1', blink: false },
                { n: copy.products[5], q: `12 ${copy.pieces}`, p: '13 000', s: copy.good, sc: '#16a34a', sb: '#f0fdf4', a: 'ir2', blink: false },
                { n: copy.products[2], q: `3 ${copy.pieces}`, p: '2 500', s: copy.low, sc: '#d97706', sb: '#fffbeb', a: 'ir3', blink: true },
                { n: copy.products[1], q: `28 ${copy.pieces}`, p: '65 000', s: copy.good, sc: '#16a34a', sb: '#f0fdf4', a: 'ir4', blink: false },
              ] as { n: string; q: string; p: string; s: string; sc: string; sb: string; a: string; blink: boolean }[]).map(row => (
                <div key={row.n} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1.3fr', gap: 12, padding: '11px 0', borderBottom: '1px solid #f1f5f9', alignItems: 'center', animation: `${row.a} 18s linear infinite` }}>
                  <span style={{ fontSize: 13, fontWeight: 500, color: '#0f172a' }}>{row.n}</span>
                  <span style={{ fontSize: 13, color: '#475569' }}>{row.q}</span>
                  <span style={{ fontSize: 13, color: '#475569' }}>{row.p}</span>
                  <span style={{ fontSize: 11, fontWeight: 600, color: row.sc, background: row.sb, padding: '3px 8px', borderRadius: 100, display: 'inline-block', ...(row.blink ? { animation: 'lowblink 1.4s ease-in-out infinite' } : {}) }}>
                    {row.s}
                  </span>
                </div>
              ))}
            </div>

          </div>
        </div>

        {/* Tab indicators */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, marginTop: 22 }}>
          {([{ l: copy.tabs[0], a: 'ti1' }, { l: copy.tabs[1], a: 'ti2' }, { l: copy.tabs[2], a: 'ti3' }] as { l: string; a: string }[]).map(t => (
            <div key={t.l} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <div style={{ height: 8, borderRadius: 4, animation: `${t.a} 18s linear infinite` }} />
              <span style={{ fontSize: 13, color: '#94a3b8' }}>{t.l}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
