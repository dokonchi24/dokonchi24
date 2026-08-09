package com.possaas.debts;

import com.possaas.sales.PaymentMethod;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record DebtPaymentResponse(
    UUID id,
    BigDecimal amount,
    PaymentMethod paymentMethod,
    UUID createdByUserId,
    Instant createdAt
) {
  public static DebtPaymentResponse from(DebtPayment payment) {
    return new DebtPaymentResponse(
        payment.getId(), payment.getAmount(), payment.getPaymentMethod(),
        payment.getCreatedByUserId(), payment.getCreatedAt());
  }
}
