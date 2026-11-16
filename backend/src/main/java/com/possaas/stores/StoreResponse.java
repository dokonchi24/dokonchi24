package com.possaas.stores;

import java.time.Instant;
import java.util.UUID;

public record StoreResponse(
    UUID id,
    UUID accountId,
    String name,
    String address,
    String timezone,
    StoreEngine engine,
    String phone,
    java.math.BigDecimal latitude,
    java.math.BigDecimal longitude,
    java.time.LocalTime opensAt,
    java.time.LocalTime closesAt,
    boolean temporarilyClosed,
    boolean publicVisible,
    Boolean openNow,
    Instant createdAt,
    Instant updatedAt
) {

  public static StoreResponse from(Store store) {
    return new StoreResponse(
        store.getId(),
        store.getAccount().getId(),
        store.getName(),
        store.getAddress(),
        store.getTimezone(),
        store.getEngine(),
        store.getPhone(),
        store.getLatitude(),
        store.getLongitude(),
        store.getOpensAt(),
        store.getClosesAt(),
        store.isTemporarilyClosed(),
        store.isPublicVisible(),
        store.openNow(),
        store.getCreatedAt(),
        store.getUpdatedAt());
  }
}
