package com.possaas.analytics;

import java.math.BigDecimal;
import java.util.UUID;

public interface LowStockProjection {

  UUID getProductId();

  String getBarcode();

  String getName();

  BigDecimal getPurchasePrice();

  BigDecimal getSalePrice();

  BigDecimal getQuantity();
}
