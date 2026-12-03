package com.possaas.stores;

import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalTime;

/** Витрина магазина в мобильном приложении. Публикацию включает владелец. */
public record StorefrontRequest(
    @Size(max = 32) String phone,
    BigDecimal latitude,
    BigDecimal longitude,
    LocalTime opensAt,
    LocalTime closesAt,
    boolean temporarilyClosed,
    boolean publicVisible,
    /**
     * Способы выдачи заказа и тариф доставки; зона — радиус в километрах.
     * Флаги — Boolean: поле, которого нет в запросе, означает «как обычно», то есть разрешено.
     */
    Boolean deliveryEnabled,
    Boolean pickupEnabled,
    @PositiveOrZero BigDecimal deliveryFee,
    @PositiveOrZero BigDecimal freeDeliveryFrom,
    @PositiveOrZero BigDecimal deliveryRadiusKm,
    /** Ориентир времени доставки в минутах; null — срок не обещаем. */
    @PositiveOrZero Integer deliveryMinutes
) {
}
