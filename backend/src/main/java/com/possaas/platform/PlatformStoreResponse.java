package com.possaas.platform;

import com.possaas.stores.Store;
import com.possaas.stores.StoreEngine;
import java.time.Instant;
import java.util.UUID;

public record PlatformStoreResponse(
    UUID id,
    String name,
    String address,
    String timezone,
    StoreEngine engine,
    String status,
    String nickname,
    Instant createdAt,
    Instant updatedAt
) {}
