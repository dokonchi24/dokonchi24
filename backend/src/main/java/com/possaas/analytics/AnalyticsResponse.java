package com.possaas.analytics;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record AnalyticsResponse(
    UUID accountId,
    UUID storeId,
    Instant generatedAt,
    MetricSummaryResponse today,
    MetricSummaryResponse week,
    MetricSummaryResponse month,
    MetricSummaryResponse year,
    MetricSummaryResponse allTime,
    List<TopProductResponse> topProducts,
    List<LowStockResponse> lowStock,
    long lowStockTotal,
    List<TrendPointResponse> trend,
    PaymentBreakdownResponse paymentBreakdown
) {
}
