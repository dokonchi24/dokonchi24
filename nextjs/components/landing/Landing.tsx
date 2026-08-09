'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect } from 'react';
import { Space_Grotesk, IBM_Plex_Mono } from 'next/font/google';
import { LANDING_CSS } from './landing-css';
import { Hero } from './Hero';
import { TryKassa } from './TryKassa';
import { AutoDemo } from './AutoDemo';
import { useLang } from '@/components/providers/LangProvider';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { getLandingCopy } from '@/lib/landing-copy';
import {
  SalesTicker, TearSep, Features, Engines, Testimonials, Pricing, Faq, Cta, Footer,
} from './Sections';

const grotesk = Space_Grotesk({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-disp' });
const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '600'], variable: '--font-mono' });

export function Landing() {
  const { lang } = useLang();
  const copy = getLandingCopy(lang);

  // Reveal-on-scroll: единый observer, .on запускает и счётчики-барабаны (CSS)
  useEffect(() => {
    const obs = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        en.target.classList.add('on');
        obs.unobserve(en.target);
      });
    }, { threshold: 0.18 });
    document.querySelectorAll('.rv').forEach(el => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  return (
    <>
      <style>{LANDING_CSS}</style>
      <div className={`landing ${grotesk.variable} ${plexMono.variable}`}>

        {/* Навигация */}
        <div className="l-nav">
          <div className="in">
            <a className="logo" href="#hero">
              <span className="mark">
                <Image src="/logo-mark.png" alt="Do'konchi 24" width={34} height={34} />
              </span>
              <b className="disp">Do&apos;konchi 24</b>
            </a>
            <nav className="nav-links">
              {[['#features', copy.nav.features], ['#engines', copy.nav.directions], ['#try', copy.nav.demo], ['#pricing', copy.nav.pricing], ['#faq', copy.nav.faq]].map(([href, label]) => (
                <a key={href} href={href} className="nav-link">{label}</a>
              ))}
            </nav>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <LanguageSwitcher />
              <Link href="/login" className="kirish">{copy.nav.login}</Link>
              <Link href="/register" className="start">{copy.nav.start}</Link>
            </div>
          </div>
        </div>

        {/* LED-табло с живыми продажами */}
        <SalesTicker />

        <Hero />
        <TearSep />
        <Engines />
        <TearSep />
        <TryKassa />
        <TearSep />
        <Features />
        <TearSep />
        <AutoDemo />
        <TearSep />
        <Testimonials />
        <TearSep />
        <Pricing />
        <TearSep />
        <Faq />
        <Cta />
        <Footer />
      </div>
    </>
  );
}
