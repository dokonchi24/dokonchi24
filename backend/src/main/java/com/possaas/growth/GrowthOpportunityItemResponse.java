package com.possaas.growth;

import java.math.BigDecimal;
import java.util.UUID;

public record GrowthOpportunityItemResponse(
    UUID productId,
    String name,
    String reason,
    BigDecimal currentRevenue,
    BigDecimal previousRevenue,
    BigDecimal revenueGrowthPercent,
    BigDecimal marginPercent,
    BigDecimal soldQuantity,
    BigDecimal previousSoldQuantity,
    BigDecimal currentStock,
    BigDecimal daysOfStock,
    BigDecimal suggestedPurchaseQuantity,
    int suggestedStockIncreasePercent,
    BigDecimal score
) {}
