'use client';

import { createContext, useContext, useState, useEffect, useMemo, ReactNode } from 'react';
import { type Lang, type TranslationKey, DEFAULT_LANG, getT, getSavedLang, LANG_KEY } from '@/lib/i18n';
import { useOptionalSession } from '@/components/providers/AuthProvider';
import { engineProfile } from '@/lib/engines';

interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: TranslationKey) => string;
}

const LangContext = createContext<LangContextValue | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(DEFAULT_LANG);

  useEffect(() => {
    const saved = getSavedLang();
    if (saved === DEFAULT_LANG) return;

    // Смена языка (включая documentElement.lang) — строго после гидрации и
    // одним махом с состоянием, иначе сервер и клиент рендерят разный текст.
    const timer = window.setTimeout(() => {
      document.documentElement.lang = saved;
      setLangState(saved);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const setLang = (l: Lang) => {
    localStorage.setItem(LANG_KEY, l);
    document.documentElement.lang = l;
    setLangState(l);
  };

  const t = getT(lang);

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  );
}

/**
 * t() сначала смотрит в термины движка, потом падает в общий словарь.
 * У движка без переопределений (GROCERY) возвращается ровно та же функция, что и раньше.
 */
export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used within LangProvider');
  const session = useOptionalSession();
  const terms = engineProfile(session?.storeEngine).terms[ctx.lang];
  const base = ctx.t;
  const t = useMemo(
    () => (terms ? (key: TranslationKey): string => terms[key] ?? base(key) : base),
    [terms, base]
  );
  return terms ? { ...ctx, t } : ctx;
}
