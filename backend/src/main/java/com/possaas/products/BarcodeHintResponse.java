package com.possaas.products;

/**
 * Подсказка названия по штрихкоду из общей базы.
 *
 * <p>Наружу отдаём только название и число магазинов, которые его так назвали.
 * Чужие цены, закупки, остатки и принадлежность к аккаунту — коммерческая тайна
 * владельца и в подсказку не попадают никогда.
 */
public record BarcodeHintResponse(String name, long storeCount) {

  public static BarcodeHintResponse empty() {
    return new BarcodeHintResponse(null, 0);
  }
}
