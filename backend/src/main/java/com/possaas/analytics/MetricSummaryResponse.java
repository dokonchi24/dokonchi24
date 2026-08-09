package com.possaas.analytics;

import java.math.BigDecimal;

public record MetricSummaryResponse(
    BigDecimal revenue,
    BigDecimal cost,
    BigDecimal grossProfit,
    BigDecimal expenses,
    BigDecimal netProfit,
    long checks
) {
}
