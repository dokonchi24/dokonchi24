package com.possaas.users;

import java.time.Instant;
import java.util.UUID;

public record MemberResponse(
    UUID membershipId,
    UUID userId,
    UUID accountId,
    UUID storeId,
    String email,
    String name,
    UserRole role,
    Instant createdAt
) {

  public static MemberResponse from(Membership membership) {
    return new MemberResponse(
        membership.getId(),
        membership.getUser().getId(),
        membership.getAccount().getId(),
        membership.getStore() == null ? null : membership.getStore().getId(),
        membership.getUser().getEmail(),
        membership.getUser().getName(),
        membership.getRole(),
        membership.getCreatedAt());
  }
}
