package com.possaas.orders;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record CustomerOrderResponse(
    UUID id,
    UUID accountId,
    UUID storeId,
    UUID customerId,
    String customerName,
    String customerPhone,
    UUID createdByUserId,
    CustomerOrderStatus status,
    BigDecimal totalAmount,
    BigDecimal prepaidAmount,
    BigDecimal remainingAmount,
    LocalDate expectedDate,
    String note,
    UUID saleId,
    Instant createdAt,
    Instant updatedAt,
    List<CustomerOrderItemResponse> items
) {

  public static CustomerOrderResponse from(CustomerOrder order) {
    return new CustomerOrderResponse(
        order.getId(),
        order.getAccount().getId(),
        order.getStore().getId(),
        order.getCustomer().getId(),
        order.getCustomer().getFullName(),
        order.getCustomer().getPhone(),
        order.getCreatedByUserId(),
        order.getStatus(),
        order.getTotalAmount(),
        order.getPrepaidAmount(),
        order.getTotalAmount().subtract(order.getPrepaidAmount()),
        order.getExpectedDate(),
        order.getNote(),
        order.getSale() == null ? null : order.getSale().getId(),
        order.getCreatedAt(),
        order.getUpdatedAt(),
        order.getItems().stream().map(CustomerOrderItemResponse::from).toList());
  }
}
