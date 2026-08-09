package com.possaas.inventory;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record InventoryAdjustmentRequest(
    @NotNull @DecimalMin("0.000") BigDecimal quantity,
    String reason
) {
}
