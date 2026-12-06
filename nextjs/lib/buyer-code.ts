/**
 * Код покупателя для сканера на прилавке. Правила ровно те же, что в
 * BuyerCodeService на сервере: 12 цифр, начинающихся на 99. По ним касса
 * отличает код покупателя от штрихкода товара, попавшего в то же поле поиска.
 */
const PREFIX = '99';
const LENGTH = 12;

export function digitsOf(scanned: string): string {
  return scanned.replace(/\D/g, '');
}

export function looksLikeBuyerCode(scanned: string): boolean {
  const digits = digitsOf(scanned);
  return digits.length === LENGTH && digits.startsWith(PREFIX);
}

/** Код под штрихкодом читают глазами и вслух, поэтому — группами по четыре. */
export function groupBuyerCode(code: string): string {
  return digitsOf(code).replace(/(\d{4})(?=\d)/g, '$1 ');
}
