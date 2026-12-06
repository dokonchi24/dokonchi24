package com.possaas.orders;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CustomerOrderRepository extends JpaRepository<CustomerOrder, UUID> {

  @Query("""
      select distinct o
      from CustomerOrder o
      join fetch o.customer
      left join fetch o.items
      where o.id = :orderId and o.account.id = :accountId and o.store.id = :storeId
      """)
  Optional<CustomerOrder> findWithItems(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("orderId") UUID orderId);

  Optional<CustomerOrder> findByIdAndAccountIdAndStoreId(UUID id, UUID accountId, UUID storeId);

  @Query(
      value = """
          select o.id
          from CustomerOrder o
          where o.account.id = :accountId
            and o.store.id = :storeId
            and (:status is null or o.status = :status)
            and (:customerId is null or o.customer.id = :customerId)
          order by o.createdAt desc
          """,
      countQuery = """
          select count(o)
          from CustomerOrder o
          where o.account.id = :accountId
            and o.store.id = :storeId
            and (:status is null or o.status = :status)
            and (:customerId is null or o.customer.id = :customerId)
          """)
  Page<UUID> findPageIds(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("status") CustomerOrderStatus status,
      @Param("customerId") UUID customerId,
      Pageable pageable);

  @Query("""
      select distinct o
      from CustomerOrder o
      join fetch o.customer
      left join fetch o.items
      where o.id in :ids
      order by o.createdAt desc
      """)
  List<CustomerOrder> findWithItemsByIds(@Param("ids") List<UUID> ids);

  /** Заказы этого клиента, которые ещё в работе — повод №1 для слота на главной. */
  @Query("""
      select distinct o
      from CustomerOrder o
      left join fetch o.items
      where o.store.id = :storeId and o.customer.id = :customerId and o.status in :statuses
      order by o.createdAt desc
      """)
  List<CustomerOrder> findActiveForCustomer(
      @Param("storeId") UUID storeId,
      @Param("customerId") UUID customerId,
      @Param("statuses") java.util.Collection<CustomerOrderStatus> statuses);
}
