package com.possaas.publicapi;

import java.math.BigDecimal;
import java.util.UUID;

/** Позиция списка, закрытая конкретным товаром магазина. */
public record BasketLineResponse(
    String query,
    UUID productId,
    String name,
    BigDecimal salePrice
) {}
