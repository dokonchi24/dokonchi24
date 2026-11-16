package com.possaas.publicapi;

import java.util.List;

public record PublicProductPageResponse(
    List<PublicProductResponse> items,
    long total,
    int page,
    int size,
    int totalPages
) {}
