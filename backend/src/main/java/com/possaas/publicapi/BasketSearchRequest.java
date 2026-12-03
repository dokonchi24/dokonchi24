package com.possaas.publicapi;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

/**
 * Список покупок: человек идёт не за одним товаром, а за списком.
 * Ищем магазин, где есть всё сразу и дешевле в сумме.
 */
public record BasketSearchRequest(
    @NotEmpty @Size(max = 15) List<@Size(max = 120) String> items,
    BigDecimal lat,
    BigDecimal lon,
    BigDecimal radiusKm
) {}
