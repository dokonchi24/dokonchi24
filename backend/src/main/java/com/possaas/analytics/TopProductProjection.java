package com.possaas.analytics;

import java.math.BigDecimal;
import java.util.UUID;

public interface TopProductProjection {

  UUID getProductId();

  String getName();

  BigDecimal getQuantity();

  BigDecimal getRevenue();

  BigDecimal getProfit();
}
