package com.possaas.expenses;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.UUID;

public record ExpenseRequest(
    UUID createdByUserId,
    @NotBlank String description,
    @NotNull @DecimalMin("0.01") BigDecimal amount,
    @NotBlank String category,
    @NotNull PaymentMethod paymentMethod,
    String comment
) {
}
