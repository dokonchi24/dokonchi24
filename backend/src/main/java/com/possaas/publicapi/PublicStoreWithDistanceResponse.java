package com.possaas.publicapi;

import com.possaas.stores.Store;

/** Магазин в списке у покупателя: карточка плюс расстояние до него. */
public record PublicStoreWithDistanceResponse(
    PublicStoreResponse store,
    Double distanceKm,
    boolean deliveryEnabled,
    boolean pickupEnabled,
    java.math.BigDecimal deliveryFee,
    java.math.BigDecimal freeDeliveryFrom,
    java.math.BigDecimal deliveryRadiusKm,
    Integer deliveryMinutes
) {

  public static PublicStoreWithDistanceResponse from(Store store, Double distanceKm) {
    return new PublicStoreWithDistanceResponse(
        PublicStoreResponse.from(store),
        distanceKm,
        store.isDeliveryEnabled(),
        store.isPickupEnabled(),
        store.getDeliveryFee(),
        store.getFreeDeliveryFrom(),
        store.getDeliveryRadiusKm(),
        store.getDeliveryMinutes());
  }
}
