package com.possaas.expenses;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ExpenseRepository extends JpaRepository<Expense, UUID> {

  List<Expense> findByAccountIdAndStoreIdAndCreatedAtBetweenOrderByCreatedAtDesc(
      UUID accountId,
      UUID storeId,
      Instant from,
      Instant to);

  Page<Expense> findByAccountIdAndStoreIdAndCreatedAtBetweenOrderByCreatedAtDesc(
      UUID accountId,
      UUID storeId,
      Instant from,
      Instant to,
      Pageable pageable);

  @Query("""
      select coalesce(sum(e.amount), 0)
      from Expense e
      where e.account.id = :accountId
        and e.store.id = :storeId
        and e.createdAt >= :from
        and e.createdAt <= :to
      """)
  BigDecimal sumExpenses(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("from") Instant from,
      @Param("to") Instant to);
}
