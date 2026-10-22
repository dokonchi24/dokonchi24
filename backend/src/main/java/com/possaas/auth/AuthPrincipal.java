package com.possaas.auth;

import com.possaas.users.UserRole;
import java.util.UUID;

public record AuthPrincipal(
    UUID userId,
    UUID accountId,
    UUID storeId,
    UserRole role,
    String email,
    boolean platformAdmin,
    int authVersion,
    // Non-null only for memberships pinned to one store (e.g. a cashier).
    // Null means the role may operate on any store within the account.
    UUID assignedStoreId
    // String phone  // SMS flow — включить когда Eskiz аккаунт будет одобрен
) {}
