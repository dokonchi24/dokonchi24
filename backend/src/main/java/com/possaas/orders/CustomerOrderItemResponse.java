package com.possaas.orders;

import java.math.BigDecimal;
import java.util.UUID;

public record CustomerOrderItemResponse(
    UUID id,
    UUID productId,
    String partNumberRaw,
    String brand,
    String name,
    BigDecimal quantity,
    BigDecimal price,
    BigDecimal purchasePrice
) {

  public static CustomerOrderItemResponse from(CustomerOrderItem item) {
    return new CustomerOrderItemResponse(
        item.getId(),
        item.getProduct() == null ? null : item.getProduct().getId(),
        item.getPartNumberRaw(),
        item.getBrand(),
        item.getNameSnapshot(),
        item.getQuantity(),
        item.getPrice(),
        item.getPurchasePrice());
  }
}
