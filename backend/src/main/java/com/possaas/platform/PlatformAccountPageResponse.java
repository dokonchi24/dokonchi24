package com.possaas.platform;

import java.util.List;

public record PlatformAccountPageResponse(
    List<PlatformAccountResponse> items,
    long total,
    int page,
    int size,
    int totalPages
) {}
