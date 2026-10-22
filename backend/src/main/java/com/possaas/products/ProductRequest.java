package com.possaas.products;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.List;

public record ProductRequest(
    String barcode,
    @jakarta.validation.constraints.NotBlank String name,
    @NotNull ProductType productType,
    @NotNull ProductUnit unit,
    @NotNull @DecimalMin("0.00") BigDecimal purchasePrice,
    @NotNull @DecimalMin("0.00") BigDecimal salePrice,
    @DecimalMin("0.00") BigDecimal wholesalePrice,
    // ---- движок AUTO_PARTS (опционально) ----
    String brand,
    String partNumber,
    String fitment,
    String shelf,
    List<String> crossNumbers,
    java.util.UUID rackId,
    Short level,
    Short cell,
    Boolean quickAccess
) {
}
