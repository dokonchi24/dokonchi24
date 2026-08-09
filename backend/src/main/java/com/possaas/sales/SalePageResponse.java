package com.possaas.sales;

import java.math.BigDecimal;
import java.util.List;

public record SalePageResponse(
    List<SaleResponse> items,
    long total,
    int page,
    int size,
    int totalPages,
    BigDecimal revenue,
    BigDecimal profit
) {}
