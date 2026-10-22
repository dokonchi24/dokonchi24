package com.possaas.orders;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.UUID;

/** productId необязателен: деталь может ещё не существовать в каталоге. */
public record CustomerOrderItemRequest(
    UUID productId,
    @Size(max = 64) String partNumberRaw,
    @Size(max = 64) String brand,
    @Size(max = 255) String name,
    @NotNull @DecimalMin(value = "0.001") BigDecimal quantity,
    @NotNull @DecimalMin("0.00") BigDecimal price,
    @DecimalMin("0.00") BigDecimal purchasePrice
) {
}
