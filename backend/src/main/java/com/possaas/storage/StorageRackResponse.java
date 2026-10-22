package com.possaas.storage;

import java.time.Instant;
import java.util.UUID;

public record StorageRackResponse(
    UUID id,
    String code,
    String name,
    short levels,
    short cells,
    String color,
    int sortOrder,
    boolean active,
    Instant createdAt,
    Instant updatedAt
) {

  public static StorageRackResponse from(StorageRack rack) {
    return new StorageRackResponse(
        rack.getId(),
        rack.getCode(),
        rack.getName(),
        rack.getLevels(),
        rack.getCells(),
        rack.getColor(),
        rack.getSortOrder(),
        rack.isActive(),
        rack.getCreatedAt(),
        rack.getUpdatedAt());
  }
}
