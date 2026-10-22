package com.possaas.platform;

import java.time.Instant;
import java.util.UUID;

public record PlatformAuditResponse(
    UUID id,
    UUID actorUserId,
    String actorEmail,
    UUID accountId,
    UUID storeId,
    String action,
    String description,
    Instant createdAt
) {
  public static PlatformAuditResponse from(PlatformAuditLog log) {
    return new PlatformAuditResponse(log.getId(), log.getActorUserId(), log.getActorEmail(),
        log.getAccountId(), log.getStoreId(), log.getAction(), log.getDescription(), log.getCreatedAt());
  }
}
