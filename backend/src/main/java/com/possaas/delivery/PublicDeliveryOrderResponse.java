package com.possaas.delivery;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/** Что видит покупатель после оформления: номер, статус и сумма. Больше ему не нужно. */
public record PublicDeliveryOrderResponse(
    UUID orderId,
    DeliveryOrderStatus status,
    Fulfillment fulfillment,
    BigDecimal itemsAmount,
    BigDecimal deliveryFee,
    BigDecimal totalAmount,
    Instant createdAt
) {

  public static PublicDeliveryOrderResponse from(DeliveryOrder order) {
    return new PublicDeliveryOrderResponse(
        order.getId(),
        order.getStatus(),
        order.getFulfillment(),
        order.getItemsAmount(),
        order.getDeliveryFee(),
        order.getTotalAmount(),
        order.getCreatedAt());
  }
}
