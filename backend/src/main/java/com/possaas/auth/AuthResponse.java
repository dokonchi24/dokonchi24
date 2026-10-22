package com.possaas.auth;

import com.possaas.users.UserRole;
import java.time.LocalDate;
import java.util.UUID;

public record AuthResponse(
    String token,
    UUID userId,
    UUID accountId,
    String accountName,
    UUID storeId,
    String storeName,
    String storeEngine,
    UserRole role,
    String email,
    // String phone,  // SMS flow — включить когда Eskiz аккаунт будет одобрен
    String name,
    String plan,
    /** Последний оплаченный день PRO включительно; null — бессрочно или FREE. */
    LocalDate paidUntil,
    boolean platformAdmin,
    boolean storeLocked,
    // true — аккаунт только что создан (Google-вход по незнакомой почте):
    // фронт предупреждает, что это новый пустой аккаунт, а не потерянные данные
    boolean newAccount
) {}
