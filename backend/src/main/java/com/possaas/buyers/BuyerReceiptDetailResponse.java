package com.possaas.buyers;

import com.possaas.sales.PaymentMethod;
import com.possaas.sales.Sale;
import com.possaas.sales.SaleItem;
import com.possaas.sales.SaleStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Состав чека: позиции, количества, цены, итог и способ оплаты. */
public record BuyerReceiptDetailResponse(
    UUID saleId,
    UUID storeId,
    String storeName,
    Instant createdAt,
    BigDecimal subtotal,
    BigDecimal discountTotal,
    BigDecimal total,
    BigDecimal paidAmount,
    PaymentMethod paymentMethod,
    boolean onCredit,
    SaleStatus status,
    List<Item> items
) {

  /** Позиция чека глазами покупателя: без закупочной цены и прибыли. */
  public record Item(
      String name,
      String barcode,
      BigDecimal quantity,
      BigDecimal price,
      BigDecimal lineTotal,
      /** Сколько из этой позиции уже вернули. */
      BigDecimal returnedQuantity
  ) {

    static Item from(SaleItem item) {
      return new Item(
          item.getNameSnapshot(),
          item.getBarcodeSnapshot(),
          item.getQuantity(),
          item.getSalePrice(),
          item.getLineTotal(),
          item.getReturnedQuantity());
    }
  }

  public static BuyerReceiptDetailResponse from(Sale sale) {
    return new BuyerReceiptDetailResponse(
        sale.getId(),
        sale.getStore().getId(),
        sale.getStore().getName(),
        sale.getCreatedAt(),
        sale.getSubtotal(),
        sale.getDiscountTotal(),
        sale.getTotal(),
        sale.getPaidAmount(),
        sale.getPaymentMethod(),
        sale.getPaidAmount().compareTo(sale.getTotal()) < 0,
        sale.getStatus(),
        sale.getItems().stream().map(Item::from).toList());
  }
}
