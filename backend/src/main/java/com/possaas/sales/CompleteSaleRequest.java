package com.possaas.sales;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record CompleteSaleRequest(
    UUID cashierUserId,
    @NotNull PaymentMethod paymentMethod,
    @DecimalMin("0.00") BigDecimal discountTotal,
    @NotEmpty List<@Valid CompleteSaleItemRequest> items,
    UUID customerId,
    LocalDate dueDate,
    @DecimalMin("0.00") BigDecimal paidAmount,
    /** null = RETAIL: продуктовая касса тариф не передаёт. */
    PriceTier priceTier
) {
}
