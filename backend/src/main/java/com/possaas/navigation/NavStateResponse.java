package com.possaas.navigation;

/**
 * Состояние магазина, по которому меню решает, какие разделы показывать.
 *
 * <p>Смысл в том, что новому магазину не нужны аналитика, закупка и доставка:
 * разделы выходят по мере того, как в них появляется содержимое.
 */
public record NavStateResponse(
    long products,
    long sales,
    boolean storefrontPublished,
    long activeDeliveryOrders,
    long members) {
}
