package com.possaas.customers;

import com.possaas.slot.SlotCard;
import java.math.BigDecimal;

/**
 * Покупатель, привязанный к продаже сканированием кода. Кассир видит имя,
 * долг и одну строку по тем же правилам приоритета, что и слот на главной
 * у покупателя — второй логики приоритета в системе нет.
 */
public record PosBuyerResponse(
    CustomerResponse customer,
    /** Код, по которому его нашли: кассир сверяет его с экраном покупателя. */
    String buyerCode,
    BigDecimal debtOutstanding,
    SlotCard slot
) {
}
