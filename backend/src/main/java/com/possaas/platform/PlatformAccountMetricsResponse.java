package com.possaas.platform;

import java.math.BigDecimal;
import java.time.Instant;

public record PlatformAccountMetricsResponse(
    BigDecimal revenue30Days,
    BigDecimal profit30Days,
    long checks30Days,
    long productCount,
    BigDecimal inventoryQuantity,
    Instant lastSaleAt
) {}
