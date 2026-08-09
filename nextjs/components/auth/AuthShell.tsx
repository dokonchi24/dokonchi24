'use client';

import { ReactNode, useEffect, useState } from 'react';
import Image from 'next/image';
import { useLang } from '@/components/providers/LangProvider';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { getLandingCopy } from '@/lib/landing-copy';

const AUTH_CSS = `
@keyframes au-stamp{0%{opacity:0;transform:scale(1.7) rotate(-10deg);}60%{opacity:1;transform:scale(.94) rotate(-3deg);}100%{opacity:1;transform:scale(1) rotate(-3deg);}}
@keyframes au-blink{0%,100%{opacity:1;}50%{opacity:.25;}}
@keyframes au-float{0%,100%{transform:translateY(0) rotate(var(--rot,0deg));}50%{transform:translateY(-10px) rotate(var(--rot,0deg));}}
.auth-bg{
  background:#f6f7fb;position:relative;overflow:hidden;
  background-image:
    linear-gradient(rgba(99,102,241,.055) 1px,transparent 1px),
    linear-gradient(90deg,rgba(99,102,241,.055) 1px,transparent 1px);
  background-size:32px 32px;
}
.au-receipt{position:absolute;z-index:1;width:170px;background:#fdfdfd;border:1px solid #ececf3;padding:14px 14px 18px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;box-shadow:0 14px 34px rgba(15,23,42,.1);animation:au-float 6s ease-in-out infinite;}
.au-receipt::after{content:'';position:absolute;left:0;right:0;bottom:-10px;height:11px;
  background:linear-gradient(-45deg,#fdfdfd 7px,transparent 0),linear-gradient(45deg,#fdfdfd 7px,transparent 0);
  background-size:14px 11px;background-repeat:repeat-x;filter:drop-shadow(0 3px 3px rgba(15,23,42,.06));}
.au-receipt .h{text-align:center;font-size:9px;letter-spacing:.18em;color:#94a3b8;border-bottom:1px dashed #cbd5e1;padding-bottom:7px;margin-bottom:8px;text-transform:uppercase;}
.au-receipt .r{display:flex;justify-content:space-between;font-size:10.5px;color:#475569;padding:2.5px 0;}
.au-receipt .r b{font-weight:600;}
.au-receipt .t{display:flex;justify-content:space-between;border-top:1px dashed #cbd5e1;margin-top:6px;padding-top:7px;font-size:11px;font-weight:600;color:#0f172a;}
.au-receipt .t .s{color:#4f46e5;}
.au-receipt .bc{height:16px;margin-top:8px;background:repeating-linear-gradient(90deg,#334155 0 2px,transparent 2px 5px,#334155 5px 6px,transparent 6px 9px);opacity:.7;}
@media(max-width:900px){.au-receipt{display:none;}}
.auth-card{opacity:0;transform:translateY(22px);transition:opacity .7s cubic-bezier(.2,.7,.3,1),transform .7s cubic-bezier(.2,.7,.3,1);}
.auth-card.on{opacity:1;transform:translateY(0);}
.auth-card form>*{opacity:0;transform:translateY(10px);transition:opacity .55s cubic-bezier(.2,.7,.3,1),transform .55s cubic-bezier(.2,.7,.3,1);}
.auth-card.on form>*{opacity:1;transform:translateY(0);}
${Array.from({ length: 9 }, (_, i) => `.auth-card.on form>*:nth-child(${i + 1}){transition-delay:${0.15 + i * 0.06}s;}`).join('\n')}
.auth-logo{width:56px;height:56px;display:flex;align-items:center;justify-content:center;margin:0 auto 12px;filter:drop-shadow(0 10px 22px rgba(30,27,75,.25));opacity:0;}
.auth-card.on .auth-logo{animation:au-stamp .5s cubic-bezier(.3,1.4,.4,1) .1s forwards;}
.auth-live{display:inline-flex;align-items:center;gap:7px;font-family:ui-monospace,Menlo,monospace;font-size:11px;letter-spacing:.16em;color:#94a3b8;text-transform:uppercase;margin-top:6px;}
.auth-live .dot{width:7px;height:7px;border-radius:50%;background:#4ade80;animation:au-blink 1.6s ease-in-out infinite;}
@media (prefers-reduced-motion: reduce){
  .au-receipt,.auth-live .dot{animation:none !important;}
  .auth-card,.auth-card form>*{opacity:1 !important;transform:none !important;transition:none !important;}
  .auth-card.on .auth-logo,.auth-logo{animation:none !important;opacity:1 !important;transform:rotate(-3deg);}
}
`;

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  const { lang, t } = useLang();
  const receiptCopy = getLandingCopy(lang).hero;
  const [on, setOn] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setOn(true)));
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="auth-bg min-h-screen flex items-center justify-center px-4 py-10">
      <style>{AUTH_CSS}</style>
      <LanguageSwitcher className="absolute right-4 top-4 z-20" />

      {/* Чеки-декорации по бокам */}
      <div className="au-receipt" style={{ left: '9%', top: '18%', ['--rot' as never]: '-4deg' }} aria-hidden="true">
        <div className="h">{receiptCopy.receipts[0].store} · 09:42</div>
        <div className="r"><span>{receiptCopy.receipts[0].items[0]}</span><b>5 000</b></div>
        <div className="r"><span>{receiptCopy.receipts[0].items[1]}</span><b>7 500</b></div>
        <div className="t"><span>{receiptCopy.receipt.total}</span><span className="s">12 500</span></div>
        <div className="bc" />
      </div>
      <div className="au-receipt" style={{ right: '8%', bottom: '16%', animationDelay: '.9s', ['--rot' as never]: '3deg' }} aria-hidden="true">
        <div className="h">{receiptCopy.receipts[2].store} · 09:44</div>
        <div className="r"><span>{receiptCopy.receipts[2].items[0]}</span><b>13 000</b></div>
        <div className="r"><span>{receiptCopy.receipts[2].items[1]}</span><b>25 000</b></div>
        <div className="t"><span>{receiptCopy.receipt.total}</span><span className="s">38 000</span></div>
        <div className="bc" />
      </div>

      <div className={`auth-card${on ? ' on' : ''} w-full max-w-sm relative z-10`}>
        <div className="text-center mb-8">
          <div className="auth-logo"><Image src="/logo-mark.png" alt="Do'konchi 24" width={56} height={56} /></div>
          <div className="text-2xl font-bold text-gray-900 mb-1">{title}</div>
          <p className="text-sm text-gray-500">{subtitle}</p>
          <div className="auth-live"><span className="dot" /> {t('auth.online')}</div>
        </div>
        {children}
        {footer}
      </div>
    </div>
  );
}
