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
        store.getCreatedAt(),
        store.getUpdatedAt());
  }
}
