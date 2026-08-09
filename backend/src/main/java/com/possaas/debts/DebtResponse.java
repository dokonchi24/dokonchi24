package com.possaas.debts;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record DebtResponse(
    UUID id,
    UUID saleId,
    UUID customerId,
    String customerName,
    String customerPhone,
    BigDecimal principalAmount,
    BigDecimal paidAmount,
    BigDecimal outstandingAmount,
    LocalDate dueDate,
    String status,
    List<DebtPaymentResponse> payments,
    Instant createdAt,
    Instant updatedAt
) {
  public static DebtResponse from(Debt debt, String displayStatus) {
    BigDecimal outstanding = debt.getPrincipalAmount().subtract(debt.getPaidAmount());
    return new DebtResponse(
        debt.getId(),
        debt.getSale().getId(),
        debt.getCustomer().getId(),
        debt.getCustomer().getFullName(),
        debt.getCustomer().getPhone(),
        debt.getPrincipalAmount(),
        debt.getPaidAmount(),
        outstanding,
        debt.getDueDate(),
        displayStatus,
        debt.getPayments().stream().map(DebtPaymentResponse::from).toList(),
        debt.getCreatedAt(),
        debt.getUpdatedAt());
  }
}
