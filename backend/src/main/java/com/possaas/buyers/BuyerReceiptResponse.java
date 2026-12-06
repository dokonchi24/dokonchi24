package com.possaas.buyers;

import com.possaas.sales.PaymentMethod;
import com.possaas.sales.Sale;
import com.possaas.sales.SaleStatus;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Чек в списке покупателя. Себестоимость и прибыль наружу не уходят никогда —
 * это чужая коммерческая информация, покупателю нужны только его покупки.
 */
public record BuyerReceiptResponse(
    UUID saleId,
    UUID storeId,
    String storeName,
    Instant createdAt,
    BigDecimal total,
    int itemCount,
    PaymentMethod paymentMethod,
    /** Покупка в долг: заплатил меньше суммы чека. */
    boolean onCredit,
    SaleStatus status
) {

  public static BuyerReceiptResponse from(Sale sale) {
    return new BuyerReceiptResponse(
        sale.getId(),
        sale.getStore().getId(),
        sale.getStore().getName(),
        sale.getCreatedAt(),
        sale.getTotal(),
        sale.getItems().size(),
        sale.getPaymentMethod(),
        sale.getPaidAmount().compareTo(sale.getTotal()) < 0,
        sale.getStatus());
  }
}
