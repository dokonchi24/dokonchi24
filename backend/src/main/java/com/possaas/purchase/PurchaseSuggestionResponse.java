package com.possaas.purchase;

import java.math.BigDecimal;
import java.util.UUID;

public record PurchaseSuggestionResponse(
    UUID productId,
    String barcode,
    String name,
    String unit,
    BigDecimal currentStock,
    BigDecimal sold7,
    BigDecimal sold14,
    BigDecimal sold30,
    BigDecimal sold90,
    BigDecimal sold180,
    BigDecimal sold365,
    double avgDailyUsage,
    double trendPercent,
    Double daysRemaining,
    BigDecimal suggestedQty,
    BigDecimal plannedQty,
    BigDecimal purchasePrice,
    BigDecimal salePrice,
    BigDecimal suggestedCost,
    BigDecimal plannedCost,
    String priority,
    double priorityScore,
    String reason,
    boolean missingPurchasePrice
) {}
