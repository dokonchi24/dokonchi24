package com.possaas.assistant;

public record AiUsageStatusResponse(
    boolean configured,
    int dailyLimit,
    long usedToday,
    long remainingToday,
    long inputTokensToday,
    long outputTokensToday
) {}

