package com.possaas.debts;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DebtPaymentRepository extends JpaRepository<DebtPayment, UUID> {
  List<DebtPayment> findByAccountIdAndStoreIdAndInitialPaymentFalseAndCreatedAtBetween(
      UUID accountId, UUID storeId, Instant from, Instant to);
}
