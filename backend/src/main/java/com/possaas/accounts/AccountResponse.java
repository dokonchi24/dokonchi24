package com.possaas.accounts;

import java.time.Instant;
import java.util.UUID;

public record AccountResponse(
    UUID id,
    String name,
    String status,
    String plan,
    Instant createdAt,
    Instant updatedAt
) {

  public static AccountResponse from(Account account) {
    return new AccountResponse(
        account.getId(),
        account.getName(),
        account.getStatus(),
        account.getPlan(),
        account.getCreatedAt(),
        account.getUpdatedAt());
  }
}
