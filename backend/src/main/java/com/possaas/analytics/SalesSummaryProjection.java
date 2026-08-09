package com.possaas.analytics;

import java.math.BigDecimal;

public interface SalesSummaryProjection {

  BigDecimal getRevenue();

  BigDecimal getCost();

  BigDecimal getGrossProfit();

  long getChecks();
}
