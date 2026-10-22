package com.possaas.orders;

import java.util.List;

public record CustomerOrderPageResponse(
    List<CustomerOrderResponse> items,
    long total,
    int page,
    int size,
    int totalPages
) {}
