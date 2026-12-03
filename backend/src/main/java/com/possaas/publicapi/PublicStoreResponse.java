package com.possaas.publicapi;

import com.possaas.stores.Store;
import com.possaas.stores.StoreEngine;
import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.UUID;

/** Карточка магазина для покупателя. Ничего внутреннего — только витрина. */
public record PublicStoreResponse(
    UUID id,
    String name,
    StoreEngine engine,
    String address,
    String phone,
    BigDecimal latitude,
    BigDecimal longitude,
    LocalTime opensAt,
    LocalTime closesAt,
    /** null — часы работы не указаны. */
    Boolean openNow,
    /** Минуты до закрытия, если меньше часа; иначе null. */
    Integer minutesToClose
) {

  public static PublicStoreResponse from(Store store) {
    return new PublicStoreResponse(
        store.getId(),
        store.getName(),
        store.getEngine(),
        store.getAddress(),
        store.getPhone(),
        store.getLatitude(),
        store.getLongitude(),
        store.getOpensAt(),
        store.getClosesAt(),
        store.openNow(),
        store.minutesToClose());
  }
}
