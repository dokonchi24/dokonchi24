package com.possaas.expenses;

import java.math.BigDecimal;
import java.util.List;

public record ExpensePageResponse(
    List<ExpenseResponse> items,
    long total,
    int page,
    int size,
    int totalPages,
    BigDecimal totalAmount
) {}
