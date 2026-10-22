package com.possaas.sales;

import java.math.BigDecimal;
import java.util.UUID;

public record SaleItemResponse(
    UUID id,
    UUID productId,
    String barcode,
    String name,
    BigDecimal quantity,
    BigDecimal returnedQuantity,
    BigDecimal salePrice,
    BigDecimal purchasePrice,
    BigDecimal lineTotal,
    BigDecimal costTotal,
    BigDecimal profit
) {

  public static SaleItemResponse from(SaleItem item) {
    return new SaleItemResponse(
        item.getId(),
        item.getProduct().getId(),
        item.getBarcodeSnapshot(),
        item.getNameSnapshot(),
        item.getQuantity(),
        item.getReturnedQuantity(),
        item.getSalePrice(),
        item.getPurchasePrice(),
        item.getLineTotal(),
        item.getCostTotal(),
        item.getProfit());
  }
}
