package com.possaas.customers;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CustomerRepository extends JpaRepository<Customer, UUID> {

  Optional<Customer> findByIdAndAccountId(UUID id, UUID accountId);

  boolean existsByAccountIdAndPhone(UUID accountId, String phone);

  /** Заявка с витрины приходит от того же человека: заводим его один раз. */
  Optional<Customer> findByAccountIdAndPhone(UUID accountId, String phone);

  /**
   * Все записи этого человека во всех аккаунтах. Покупатель приложения один,
   * а клиентов с его телефоном столько, в скольких магазинах он покупал.
   */
  List<Customer> findByPhone(String phone);

  @Query("""
      select c from Customer c
      where c.account.id = :accountId
        and c.active = true
        and (:query = ''
          or lower(c.fullName) like lower(concat('%', :query, '%'))
          or c.phone like concat('%', :query, '%'))
      order by c.fullName
      """)
  List<Customer> search(
      @Param("accountId") UUID accountId,
      @Param("query") String query,
      Pageable pageable);
}
