package com.possaas.growth;

import java.math.BigDecimal;
import java.util.UUID;

public interface GrowthProductProjection {
  UUID getProductId();
  String getName();
  BigDecimal getCurrentQuantity();
  BigDecimal getPreviousQuantity();
  BigDecimal getCurrentRevenue();
  BigDecimal getPreviousRevenue();
  BigDecimal getCurrentProfit();
}
