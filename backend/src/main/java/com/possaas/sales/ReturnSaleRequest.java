package com.possaas.sales;

import jakarta.validation.Valid;
import java.util.List;

/**
 * Тело возврата необязательно: без него возвращается весь чек (так вызывает продуктовая касса).
 * С items — частичный возврат указанных количеств.
 */
public record ReturnSaleRequest(
    List<@Valid ReturnSaleItemRequest> items,
    ReturnReason reason
) {
}
