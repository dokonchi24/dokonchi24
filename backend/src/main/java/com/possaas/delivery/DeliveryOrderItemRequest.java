package com.possaas.delivery;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.math.BigDecimal;
import java.util.UUID;

/** Цену берём из каталога на сервере — из запроса она не принимается. */
public record DeliveryOrderItemRequest(
    @NotNull UUID productId,
    @NotNull @Positive BigDecimal quantity
) {}
