package com.possaas.purchase;

import java.math.BigDecimal;
import java.util.List;

public record PurchaseSuggestionPageResponse(
    List<PurchaseSuggestionResponse> items,
    long total,
    int page,
    int size,
    int totalPages,
    int analysisDays,
    int coverageDays,
    int leadTimeDays,
    BigDecimal budget,
    BigDecimal totalNeedCost,
    BigDecimal plannedCost,
    BigDecimal remainingBudget,
    long plannedProducts,
    long missingPriceProducts
) {}
