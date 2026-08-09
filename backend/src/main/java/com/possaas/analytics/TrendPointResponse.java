package com.possaas.analytics;

import java.math.BigDecimal;

public record TrendPointResponse(String date, BigDecimal revenue, BigDecimal profit, long checks) {}
