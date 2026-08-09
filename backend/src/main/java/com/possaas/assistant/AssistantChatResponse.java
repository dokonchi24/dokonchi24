package com.possaas.assistant;

import java.time.Instant;

public record AssistantChatResponse(
    boolean available,
    String answer,
    String model,
    String mode,
    String errorCode,
    AiUsageStatusResponse usage,
    Instant generatedAt
) {}

