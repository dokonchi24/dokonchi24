package com.possaas.platform;

import java.util.List;

public record PlatformAuditPageResponse(
    List<PlatformAuditResponse> items,
    long total,
    int page,
    int size,
    int totalPages
) {}
