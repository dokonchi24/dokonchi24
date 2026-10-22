package com.possaas.accounts;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AccountRepository extends JpaRepository<Account, UUID> {

  boolean existsByIdAndStatusIgnoreCase(UUID id, String status);

  long countByStatusIgnoreCase(String status);

  long countByPlanIgnoreCase(String plan);

  long countByCreatedAtAfter(Instant moment);

  /**
   * PRO-аккаунты с истёкшим сроком оплаты. Бессрочные ({@code paidUntil is null})
   * никогда не попадают в выборку — их понижать нельзя.
   */
  @Query("""
      select a from Account a
      where upper(a.plan) = 'PRO' and a.paidUntil is not null and a.paidUntil < :today
      """)
  List<Account> findExpiredPro(@Param("today") LocalDate today);

  long countByPlanIgnoreCaseAndPaidUntilNotNullAndPaidUntilLessThanEqual(String plan, LocalDate boundary);

  @Query(value = """
      select distinct a from Account a
      left join Membership m on m.account = a
      left join m.user u
      where (:query = '' or lower(a.name) like lower(concat('%', :query, '%'))
        or lower(coalesce(u.name, '')) like lower(concat('%', :query, '%'))
        or lower(coalesce(u.email, '')) like lower(concat('%', :query, '%')))
        and (:plan = '' or a.plan = :plan)
        and (:status = '' or a.status = :status)
        and (:expiringOnly = false or (a.paidUntil is not null and a.paidUntil <= :expiringBefore))
      """,
      countQuery = """
      select count(distinct a) from Account a
      left join Membership m on m.account = a
      left join m.user u
      where (:query = '' or lower(a.name) like lower(concat('%', :query, '%'))
        or lower(coalesce(u.name, '')) like lower(concat('%', :query, '%'))
        or lower(coalesce(u.email, '')) like lower(concat('%', :query, '%')))
        and (:plan = '' or a.plan = :plan)
        and (:status = '' or a.status = :status)
        and (:expiringOnly = false or (a.paidUntil is not null and a.paidUntil <= :expiringBefore))
      """)
  Page<Account> findPlatformAccounts(
      @Param("query") String query,
      @Param("plan") String plan,
      @Param("status") String status,
      @Param("expiringOnly") boolean expiringOnly,
      @Param("expiringBefore") LocalDate expiringBefore,
      Pageable pageable);
}
