package com.possaas.expenses;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record ExpenseResponse(
    UUID id,
    UUID accountId,
    UUID storeId,
    UUID createdByUserId,
    String description,
    BigDecimal amount,
    String category,
    PaymentMethod paymentMethod,
    String comment,
    Instant createdAt
) {

  public static ExpenseResponse from(Expense expense) {
    return new ExpenseResponse(
        expense.getId(),
        expense.getAccount().getId(),
        expense.getStore() == null ? null : expense.getStore().getId(),
        expense.getCreatedByUserId(),
        expense.getDescription(),
        expense.getAmount(),
        expense.getCategory(),
        expense.getPaymentMethod(),
        expense.getComment(),
        expense.getCreatedAt());
  }
}
