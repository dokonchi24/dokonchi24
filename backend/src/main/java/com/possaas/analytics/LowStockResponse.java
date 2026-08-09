package com.possaas.analytics;

import java.math.BigDecimal;
import java.util.UUID;

public record LowStockResponse(
    UUID productId,
    String barcode,
    String name,
    BigDecimal purchasePrice,
    BigDecimal salePrice,
    BigDecimal quantity,
    String status
) {

  public static LowStockResponse from(LowStockProjection projection) {
    BigDecimal quantity = projection.getQuantity();
    return new LowStockResponse(
        projection.getProductId(),
        projection.getBarcode(),
        projection.getName(),
        projection.getPurchasePrice(),
        projection.getSalePrice(),
        quantity,
        quantity.signum() <= 0 ? "OUT_OF_STOCK" : "LOW_STOCK");
  }
}
