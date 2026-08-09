package com.possaas.platform;

import java.time.Instant;
import java.util.UUID;

public record PlatformAccountResponse(
    UUID id,
    String name,
    String status,
    String plan,
    long storeCount,
    long memberCount,
    String ownerEmail,
    String ownerName,
    Instant createdAt
) {}
