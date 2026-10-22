package com.possaas.inventory;

/**
 * Как найдена деталь в /inventory/parts-search. Порядок объявления задаёт порядок выдачи:
 * сначала точное совпадение артикула, затем аналоги, штрихкод и свободный текст.
 */
public enum PartMatchType {
  EXACT_PART_NUMBER,
  CROSS_NUMBER,
  BARCODE,
  TEXT
}
