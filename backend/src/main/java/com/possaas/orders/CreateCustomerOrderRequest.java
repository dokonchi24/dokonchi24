package com.possaas.orders;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record CreateCustomerOrderRequest(
    @NotNull UUID customerId,
    @NotEmpty List<@Valid CustomerOrderItemRequest> items,
    @DecimalMin("0.00") BigDecimal prepaidAmount,
    LocalDate expectedDate,
    String note
) {
}
