package com.possaas.platform;

import java.util.List;

public record PlatformAccountDetailsResponse(
    PlatformAccountResponse account,
    List<PlatformStoreResponse> stores,
    List<PlatformMemberResponse> members,
    PlatformAccountMetricsResponse metrics,
    List<PlatformBillingRecordResponse> billing
) {}
