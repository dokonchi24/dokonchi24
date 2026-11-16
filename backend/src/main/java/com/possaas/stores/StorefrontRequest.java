package com.possaas.stores;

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
    boolean publicVisible
) {
}
