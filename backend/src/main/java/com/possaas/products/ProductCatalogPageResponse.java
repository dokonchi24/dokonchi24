package com.possaas.products;

import java.util.List;

public record ProductCatalogPageResponse(
    List<ProductCatalogItemResponse> items,
    long total,
    int page,
    int size,
    int totalPages
) {}
