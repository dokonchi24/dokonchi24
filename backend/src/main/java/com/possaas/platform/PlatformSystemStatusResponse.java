package com.possaas.platform;

import java.time.Instant;
import java.util.List;

public record PlatformSystemStatusResponse(
    String application,
    String version,
    String database,
    Long databaseBytes,
    String migrationVersion,
    Instant startedAt,
    Instant checkedAt,
    long errors24Hours,
    List<PlatformHttpErrorResponse> recentErrors
) {}
