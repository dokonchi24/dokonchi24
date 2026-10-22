package com.possaas.orders;

import com.possaas.sales.PaymentMethod;

/**
 * Тело выдачи необязательно: по умолчанию наличные.
 * Тариф цены здесь не нужен — позиции продаются по цене, зафиксированной в заказе.
 */
public record IssueCustomerOrderRequest(PaymentMethod paymentMethod) {
}
