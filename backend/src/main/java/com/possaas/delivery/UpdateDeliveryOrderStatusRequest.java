package com.possaas.delivery;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateDeliveryOrderStatusRequest(
    @NotNull DeliveryOrderStatus status,
    @Size(max = 255) String cancelReason
) {}
