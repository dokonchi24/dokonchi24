package com.possaas.delivery;

import java.math.BigDecimal;
import java.util.UUID;

public record DeliveryOrderItemResponse(
    UUID productId,
    String name,
    String barcode,
    BigDecimal quantity,
    BigDecimal price,
    BigDecimal lineTotal
) {

  public static DeliveryOrderItemResponse from(DeliveryOrderItem item) {
    return new DeliveryOrderItemResponse(
        item.getProduct() == null ? null : item.getProduct().getId(),
        item.getNameSnapshot(),
        item.getBarcodeSnapshot(),
        item.getQuantity(),
        item.getPrice(),
        item.lineTotal());
  }
}
