'use client';

import { useLang } from '@/components/providers/LangProvider';
import { SUPPORTED_LANGS } from '@/lib/i18n';
import { cn } from '@/lib/utils';

interface LanguageSwitcherProps {
  theme?: 'light' | 'dark';
  className?: string;
}

export function LanguageSwitcher({ theme = 'light', className }: LanguageSwitcherProps) {
  const { lang, setLang } = useLang();

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-xl p-1',
        theme === 'dark' ? 'bg-white/[0.06]' : 'bg-gray-100',
        className
      )}
      role="group"
      aria-label="Language"
    >
      {SUPPORTED_LANGS.map(item => (
        <button
          key={item}
          type="button"
          onClick={() => setLang(item)}
          aria-pressed={lang === item}
          className={cn(
            'rounded-lg px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors',
            theme === 'dark'
              ? lang === item
                ? 'bg-indigo-500/35 text-indigo-200'
                : 'text-white/40 hover:text-white/70'
              : lang === item
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-gray-400 hover:text-gray-700'
          )}
        >
          {item}
        </button>
      ))}
    </div>
  );
}
