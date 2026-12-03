package com.possaas.publicapi;

import java.util.List;

public record PublicSearchPageResponse(
    List<PublicSearchHitResponse> items,
    long total,
    int page,
    int size,
    int totalPages,
    /** true — показаны не все совпадения: поиск ограничен по глубине. */
    boolean truncated
) {}
