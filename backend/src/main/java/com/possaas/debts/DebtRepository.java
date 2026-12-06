package com.possaas.debts;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DebtRepository extends JpaRepository<Debt, UUID> {

  @EntityGraph(attributePaths = {"customer", "payments"})
  List<Debt> findByAccountIdAndStoreIdOrderByDueDateAscCreatedAtDesc(UUID accountId, UUID storeId);

  Optional<Debt> findByAccountIdAndStoreIdAndSaleId(UUID accountId, UUID storeId, UUID saleId);

  @EntityGraph(attributePaths = {"account", "customer", "store"})
  List<Debt> findByStatus(DebtStatus status);

  /** Непогашенный остаток по всем долгам клиента в аккаунте — под проверку лимита долга. */
  @Query("""
      select coalesce(sum(d.principalAmount - d.paidAmount), 0)
      from Debt d
      where d.account.id = :accountId
        and d.customer.id = :customerId
        and d.status = :status
      """)
  java.math.BigDecimal sumOutstandingByCustomer(
      @Param("accountId") UUID accountId,
      @Param("customerId") UUID customerId,
      @Param("status") DebtStatus status);

  /** Непогашенные долги клиента в этом магазине, ближний срок первым — для слота. */
  @Query("""
      select d from Debt d
      where d.store.id = :storeId
        and d.customer.id = :customerId
        and d.status = com.possaas.debts.DebtStatus.ACTIVE
        and d.principalAmount > d.paidAmount
      order by d.dueDate asc
      """)
  List<Debt> findOpenForCustomer(
      @Param("storeId") UUID storeId,
      @Param("customerId") UUID customerId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("""
      select d from Debt d
      join fetch d.customer
      where d.id = :debtId and d.account.id = :accountId and d.store.id = :storeId
      """)
  Optional<Debt> lockDebt(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("debtId") UUID debtId);
}
