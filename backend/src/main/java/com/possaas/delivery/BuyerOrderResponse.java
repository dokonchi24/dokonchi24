package com.possaas.delivery;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Заказ в истории покупателя: с названием магазина, чтобы понять, где он заказывал. */
public record BuyerOrderResponse(
    UUID orderId,
    UUID storeId,
    String storeName,
    DeliveryOrderStatus status,
    Fulfillment fulfillment,
    String address,
    BigDecimal itemsAmount,
    BigDecimal deliveryFee,
    BigDecimal totalAmount,
    String cancelReason,
    Instant createdAt,
    List<DeliveryOrderItemResponse> items
) {

  public static BuyerOrderResponse from(DeliveryOrder order) {
    return new BuyerOrderResponse(
        order.getId(),
        order.getStore().getId(),
        order.getStore().getName(),
        order.getStatus(),
        order.getFulfillment(),
        order.getAddress(),
        order.getItemsAmount(),
        order.getDeliveryFee(),
        order.getTotalAmount(),
        order.getCancelReason(),
        order.getCreatedAt(),
        order.getItems().stream().map(DeliveryOrderItemResponse::from).toList());
  }
}
