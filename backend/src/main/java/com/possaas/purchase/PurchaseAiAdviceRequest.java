package com.possaas.purchase;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record PurchaseAiAdviceRequest(
    @Min(1) @Max(365) int analysisDays,
    @Min(1) @Max(90) int coverageDays,
    BigDecimal budget,
    @Size(max = 8) String language,
    @Size(max = 500) String question) {}
