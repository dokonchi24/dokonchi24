package com.possaas.delivery;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

/**
 * Заказ с витрины. Аккаунт покупателю не обязателен: достаточно имени и телефона.
 * Адрес нужен только доставке — при самовывозе покупатель забирает заказ сам.
 */
public record CreateDeliveryOrderRequest(
    @NotBlank @Size(max = 200) String buyerName,
    @NotBlank @Size(max = 40) String buyerPhone,
    @NotNull Fulfillment fulfillment,
    @Size(max = 500) String address,
    @Size(max = 2000) String note,
    BigDecimal latitude,
    BigDecimal longitude,
    @NotEmpty @Valid List<DeliveryOrderItemRequest> items
) {}
