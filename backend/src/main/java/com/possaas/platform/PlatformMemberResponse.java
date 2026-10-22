package com.possaas.platform;

import com.possaas.users.Membership;
import com.possaas.users.UserRole;
import java.time.Instant;
import java.util.UUID;

public record PlatformMemberResponse(
    UUID membershipId,
    UUID userId,
    String name,
    String email,
    String phone,
    UserRole role,
    UUID storeId,
    String storeName,
    boolean active,
    Instant lastLoginAt,
    Instant createdAt
) {

  public static PlatformMemberResponse from(Membership membership) {
    return new PlatformMemberResponse(
        membership.getId(),
        membership.getUser().getId(),
        membership.getUser().getName(),
        membership.getUser().getEmail(),
        membership.getUser().getPhone(),
        membership.getRole(),
        membership.getStore() == null ? null : membership.getStore().getId(),
        membership.getStore() == null ? null : membership.getStore().getName(),
        membership.getUser().isActive(),
        membership.getUser().getLastLoginAt(),
        membership.getCreatedAt());
  }
}
