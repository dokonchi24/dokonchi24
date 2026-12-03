'use client';

import { ApiError } from './api';
import type { TranslationKey } from './i18n';

/**
 * Витрина отдаёт код вида `error.address_required`, иногда с уточнением
 * после вертикальной черты. Текст подбираем по языку интерфейса, а не по тому,
 * на каком языке написано сообщение в бэкенде.
 */
export function describeError(
  error: unknown,
  t: (key: TranslationKey) => string,
  fallbackKey: TranslationKey
): string {
  if (!(error instanceof ApiError)) {
    return t(fallbackKey);
  }
  const [code, detail] = error.message.split('|');
  if (!code.startsWith('error.')) {
    // не наш код — показываем как есть, это сообщение от другого слоя
    return error.message || t(fallbackKey);
  }
  const translated = t(code as TranslationKey);
  // t() возвращает сам ключ, когда перевода нет — значит код новый и текста для него ещё нет
  const text = translated === code ? t(fallbackKey) : translated;
  return detail ? `${text}: ${detail}` : text;
}
