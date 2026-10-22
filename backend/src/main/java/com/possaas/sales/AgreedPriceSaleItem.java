package com.possaas.sales;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * Позиция продажи с заранее согласованной ценой — внутренний тип для выдачи заказа под клиента.
 * В публичный CompleteSaleItemRequest цену не выносим: иначе через открытый API можно было бы
 * продать по произвольной цене.
 */
public record AgreedPriceSaleItem(
    UUID productId,
    BigDecimal quantity,
    BigDecimal unitPrice
) {
}
