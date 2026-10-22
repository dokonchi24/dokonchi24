package com.possaas.platform;

import java.math.BigDecimal;
import java.time.Instant;

public interface PlatformAccountMetricsProjection {
  BigDecimal getRevenue();
  BigDecimal getProfit();
  long getChecks();
  Instant getLastSaleAt();
}
