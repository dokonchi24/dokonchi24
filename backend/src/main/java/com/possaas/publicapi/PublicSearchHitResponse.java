package com.possaas.publicapi;

import com.possaas.inventory.Inventory;
import com.possaas.stores.Store;

/**
 * Находка поиска: товар вместе с магазином, где он лежит.
 * Покупателю в одной строке нужны название магазина, цена, расстояние и статус — как в ТЗ.
 */
public record PublicSearchHitResponse(
    PublicStoreResponse store,
    PublicProductResponse product,
    /** Километры до покупателя; null — координат нет. */
    Double distanceKm
) {

  public static PublicSearchHitResponse from(Inventory inventory, Double distanceKm) {
    Store store = inventory.getStore();
    return new PublicSearchHitResponse(
        PublicStoreResponse.from(store),
        PublicProductResponse.from(inventory),
        distanceKm);
  }
}
