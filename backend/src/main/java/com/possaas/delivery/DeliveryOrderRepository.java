package com.possaas.delivery;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DeliveryOrderRepository extends JpaRepository<DeliveryOrder, UUID> {

  @Query("""
      select distinct o from DeliveryOrder o
        left join fetch o.items
      where o.account.id = :accountId and o.store.id = :storeId and o.id = :orderId
      """)
  Optional<DeliveryOrder> findWithItems(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("orderId") UUID orderId);

  @Query("""
      select o from DeliveryOrder o
      where o.account.id = :accountId and o.store.id = :storeId
        and (:statuses is null or o.status in :statuses)
      order by o.createdAt desc
      """)
  Page<DeliveryOrder> findPage(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("statuses") List<DeliveryOrderStatus> statuses,
      Pageable pageable);

  /** Позиции грузим одним запросом на всю страницу, чтобы не ловить N+1. */
  @Query("""
      select distinct o from DeliveryOrder o
        left join fetch o.items
      where o in :orders
      """)
  List<DeliveryOrder> fetchItems(@Param("orders") List<DeliveryOrder> orders);

  long countByAccountIdAndStoreIdAndStatus(UUID accountId, UUID storeId, DeliveryOrderStatus status);

  List<DeliveryOrder> findTop20ByBuyerPhoneOrderByCreatedAtDesc(String buyerPhone);

  /**
   * Незакрытые заказы этого человека в этом магазине — повод №1 для слота.
   * Ищем по телефону, а не по покупателю приложения: тот же человек мог
   * оформить заказ и без входа, и это всё равно его заказ.
   */
  @Query("""
      select distinct o from DeliveryOrder o
        left join fetch o.items
      where o.store.id = :storeId and o.buyerPhone = :phone and o.status in :statuses
      order by o.createdAt desc
      """)
  List<DeliveryOrder> findActiveForPhone(
      @Param("storeId") UUID storeId,
      @Param("phone") String phone,
      @Param("statuses") java.util.Collection<DeliveryOrderStatus> statuses);

  /** История покупателя: его заказы во всех магазинах, свежие сверху. */
  @Query("""
      select distinct o from DeliveryOrder o
        join fetch o.store s
        left join fetch o.items
      where o.buyer.id = :buyerId
      order by o.createdAt desc
      """)
  List<DeliveryOrder> findBuyerHistory(@Param("buyerId") UUID buyerId);

  /** Незакрытые заказы — их число висит рядом с пунктом «Доставка». */
  long countByAccountIdAndStoreIdAndStatusIn(
      UUID accountId, UUID storeId, java.util.Collection<DeliveryOrderStatus> statuses);
}
