package com.possaas.purchase;

import java.time.Instant;

public record PurchaseAiAdviceResponse(
    boolean available,
    String advice,
    String model,
    String errorCode,
    Instant generatedAt) {}
