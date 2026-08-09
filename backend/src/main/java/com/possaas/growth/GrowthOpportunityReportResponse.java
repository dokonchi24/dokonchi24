package com.possaas.growth;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record GrowthOpportunityReportResponse(
    UUID accountId,
    UUID storeId,
    int analysisDays,
    Instant generatedAt,
    BigDecimal currentRevenue,
    BigDecimal previousRevenue,
    BigDecimal revenueGrowthPercent,
    BigDecimal currentProfit,
    BigDecimal marginPercent,
    int soldProducts,
    int opportunityCount,
    List<GrowthOpportunityItemResponse> opportunities
) {}
