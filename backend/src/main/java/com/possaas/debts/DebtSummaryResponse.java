package com.possaas.debts;

import java.math.BigDecimal;

public record DebtSummaryResponse(
    long activeCount,
    long dueSoonCount,
    long overdueCount,
    BigDecimal totalOutstanding,
    BigDecimal dueSoonAmount,
    BigDecimal overdueAmount
) {}
