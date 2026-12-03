package com.possaas.delivery;

import java.math.BigDecimal;

/** Расчёт до подтверждения заказа: товары, доставка и итог — тремя строками, как в ТЗ. */
public record DeliveryQuoteResponse(
    Fulfillment fulfillment,
    BigDecimal itemsAmount,
    BigDecimal deliveryFee,
    BigDecimal totalAmount,
    boolean insideZone,
    /** null — расстояние неизвестно: нет координат покупателя или магазина. */
    Double distanceKm,
    BigDecimal radiusKm
) {}
