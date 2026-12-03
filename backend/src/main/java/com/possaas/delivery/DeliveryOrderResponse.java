package com.possaas.delivery;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record DeliveryOrderResponse(
    UUID orderId,
    DeliveryOrderStatus status,
    Fulfillment fulfillment,
    String buyerName,
    String buyerPhone,
    String address,
    String note,
    BigDecimal latitude,
    BigDecimal longitude,
    BigDecimal itemsAmount,
    BigDecimal deliveryFee,
    BigDecimal totalAmount,
    String cancelReason,
    Instant createdAt,
    Instant updatedAt,
    List<DeliveryOrderItemResponse> items
) {

  public static DeliveryOrderResponse from(DeliveryOrder order) {
    return new DeliveryOrderResponse(
        order.getId(),
        order.getStatus(),
        order.getFulfillment(),
        order.getBuyerName(),
        order.getBuyerPhone(),
        order.getAddress(),
        order.getNote(),
        order.getLatitude(),
        order.getLongitude(),
        order.getItemsAmount(),
        order.getDeliveryFee(),
        order.getTotalAmount(),
        order.getCancelReason(),
        order.getCreatedAt(),
        order.getUpdatedAt(),
        order.getItems().stream().map(DeliveryOrderItemResponse::from).toList());
  }
}
