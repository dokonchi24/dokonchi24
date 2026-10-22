package com.possaas.platform;

import java.time.Instant;
import java.util.UUID;

public record PlatformHttpErrorResponse(
    UUID id, UUID userId, String method, String path, int status, String message, Instant createdAt
) {
  public static PlatformHttpErrorResponse from(PlatformHttpError error) {
    return new PlatformHttpErrorResponse(error.getId(), error.getUserId(), error.getMethod(), error.getPath(),
        error.getStatus(), error.getMessage(), error.getCreatedAt());
  }
}
