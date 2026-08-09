package com.possaas.analytics;

import java.math.BigDecimal;

public record PaymentBreakdownResponse(
    BigDecimal cashRevenue, long cashCount,
    BigDecimal cardRevenue, long cardCount,
    BigDecimal transferRevenue, long transferCount
) {}
