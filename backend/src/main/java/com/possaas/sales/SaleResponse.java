package com.possaas.sales;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record SaleResponse(
    UUID id,
    UUID accountId,
    UUID storeId,
    UUID cashierUserId,
    /** Покупатель чека; null у обычной продажи без привязки. */
    UUID customerId,
    SaleStatus status,
    PaymentMethod paymentMethod,
    BigDecimal paidAmount,
    BigDecimal subtotal,
    BigDecimal discountTotal,
    BigDecimal total,
    BigDecimal costTotal,
    BigDecimal profit,
    UUID originalSaleId,
    ReturnReason returnReason,
    Instant createdAt,
    List<SaleItemResponse> items
) {

  public static SaleResponse from(Sale sale) {
    return new SaleResponse(
        sale.getId(),
        sale.getAccount().getId(),
        sale.getStore().getId(),
        sale.getCashierUserId(),
        // getId у ленивой ссылки не поднимает клиента из базы — списку продаж это важно
        sale.getCustomer() == null ? null : sale.getCustomer().getId(),
        sale.getStatus(),
        sale.getPaymentMethod(),
        sale.getPaidAmount(),
        sale.getSubtotal(),
        sale.getDiscountTotal(),
        sale.getTotal(),
        sale.getCostTotal(),
        sale.getProfit(),
        sale.getOriginalSale() == null ? null : sale.getOriginalSale().getId(),
        sale.getReturnReason(),
        sale.getCreatedAt(),
        sale.getItems().stream().map(SaleItemResponse::from).toList());
  }
}
