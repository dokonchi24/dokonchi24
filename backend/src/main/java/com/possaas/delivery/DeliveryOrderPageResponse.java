package com.possaas.delivery;

import java.util.List;

public record DeliveryOrderPageResponse(
    List<DeliveryOrderResponse> items,
    long total,
    int page,
    int size,
    int totalPages,
    long newCount
) {}
