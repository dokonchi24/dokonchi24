package com.possaas.analytics;

import java.math.BigDecimal;
import java.util.UUID;

public record TopProductResponse(
    UUID productId,
    String name,
    BigDecimal quantity,
    BigDecimal revenue,
    BigDecimal profit
) {}
