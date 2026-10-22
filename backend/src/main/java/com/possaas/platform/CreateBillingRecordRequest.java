package com.possaas.platform;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;

public record CreateBillingRecordRequest(
    @NotNull @DecimalMin("0.00") BigDecimal amount,
    @Pattern(regexp = "[A-Z]{3,8}") String currency,
    @Pattern(regexp = "PAID|PENDING|FAILED|REFUNDED") String status,
    @Size(max = 500) String note,
    Instant paidAt
) {}
