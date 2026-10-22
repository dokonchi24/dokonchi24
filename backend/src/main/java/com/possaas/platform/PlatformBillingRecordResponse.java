package com.possaas.platform;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record PlatformBillingRecordResponse(
    UUID id,
    BigDecimal amount,
    String currency,
    String status,
    String note,
    Instant paidAt,
    Instant createdAt
) {
  public static PlatformBillingRecordResponse from(PlatformBillingRecord record) {
    return new PlatformBillingRecordResponse(record.getId(), record.getAmount(), record.getCurrency(),
        record.getStatus(), record.getNote(), record.getPaidAt(), record.getCreatedAt());
  }
}
