package com.possaas.sales;

import com.possaas.analytics.TopProductProjection;
import com.possaas.analytics.SalesSummaryProjection;
import com.possaas.purchase.ProductSalesQuantityProjection;
import com.possaas.purchase.ProductDemandProjection;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SaleRepository extends JpaRepository<Sale, UUID> {

  @Query(value = """
      select coalesce(sum(s.total), 0) as revenue,
        coalesce(sum(s.profit), 0) as profit,
        count(case when s.status <> 'REFUND' then 1 end) as checks,
        max(s.created_at) as lastSaleAt
      from sales s
      where s.account_id = :accountId
        and s.status in ('COMPLETED', 'PARTIALLY_RETURNED', 'REFUND')
        and s.created_at >= :from
      """, nativeQuery = true)
  com.possaas.platform.PlatformAccountMetricsProjection summarizePlatformAccount(
      @Param("accountId") UUID accountId,
      @Param("from") Instant from);

  @Query("""
      select distinct s
      from Sale s
      left join fetch s.items
      where s.account.id = :accountId
        and s.store.id = :storeId
        and s.createdAt >= :from
        and s.createdAt <= :to
      order by s.createdAt desc
      """)
  List<Sale> findStoreSales(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("from") Instant from,
      @Param("to") Instant to);

  @Query("""
      select s
      from Sale s
      where s.account.id = :accountId
        and s.store.id = :storeId
        and s.createdAt >= :from
        and s.createdAt <= :to
      order by s.createdAt desc
      """)
  List<Sale> findStoreSaleSummaries(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("from") Instant from,
      @Param("to") Instant to);

  @Query(
      value = """
          select s.id
          from Sale s
          where s.account.id = :accountId
            and s.store.id = :storeId
            and s.createdAt >= :from
            and s.createdAt <= :to
          order by s.createdAt desc
          """,
      countQuery = """
          select count(s)
          from Sale s
          where s.account.id = :accountId
            and s.store.id = :storeId
            and s.createdAt >= :from
            and s.createdAt <= :to
          """)
  Page<UUID> findStoreSaleIds(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("from") Instant from,
      @Param("to") Instant to,
      Pageable pageable);

  @Query("""
      select distinct s
      from Sale s
      left join fetch s.items
      where s.id in :ids
      """)
  List<Sale> findWithItemsByIds(@Param("ids") List<UUID> ids);

  /**
   * Чеки покупателя: только настоящие покупки, без возвратных документов
   * (у них originalSale заполнен). Сначала id, потом позиции одним запросом —
   * fetch join со страницей Hibernate считал бы в памяти.
   */
  @Query("""
      select s.id from Sale s
      where s.customer.id in :customerIds and s.originalSale is null
      order by s.createdAt desc
      """)
  List<UUID> findBuyerReceiptIds(
      @Param("customerIds") java.util.Collection<UUID> customerIds, Pageable pageable);

  @Query("""
      select distinct s
      from Sale s
      join fetch s.store
      left join fetch s.items
      where s.id in :ids
      """)
  List<Sale> findBuyerReceiptsWithItems(@Param("ids") java.util.Collection<UUID> ids);

  /**
   * Один чек покупателя. Проверка владения — в самом запросе: чужой чек
   * не должен находиться даже по угаданному id.
   */
  @Query("""
      select distinct s
      from Sale s
      join fetch s.store
      left join fetch s.items
      where s.id = :saleId and s.customer.id in :customerIds
      """)
  java.util.Optional<Sale> findBuyerReceipt(
      @Param("saleId") UUID saleId,
      @Param("customerIds") java.util.Collection<UUID> customerIds);

  /** Возвратные документы, отменяющие указанный чек. */
  List<Sale> findByOriginalSaleIdAndStatus(UUID originalSaleId, SaleStatus status);

  @Query(value = """
      select
        coalesce(sum(s.total), 0) as revenue,
        coalesce(sum(s.cost_total), 0) as cost,
        coalesce(sum(s.profit), 0) as grossProfit,
        count(case when s.status <> 'REFUND' then 1 end) as checks
      from sales s
      where s.account_id = :accountId
        and s.store_id = :storeId
        and s.status in ('COMPLETED', 'PARTIALLY_RETURNED', 'REFUND')
        and s.created_at >= :from
        and s.created_at <= :to
      """, nativeQuery = true)
  SalesSummaryProjection summarizeCompletedSales(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("from") Instant from,
      @Param("to") Instant to);

  @Query("""
      select si.product.id as productId, coalesce(sum(si.quantity), 0) as quantity
      from SaleItem si
      join si.sale s
      where s.account.id = :accountId
        and s.store.id = :storeId
        and s.status in (com.possaas.sales.SaleStatus.COMPLETED, com.possaas.sales.SaleStatus.PARTIALLY_RETURNED, com.possaas.sales.SaleStatus.REFUND)
        and s.createdAt >= :from
        and s.createdAt <= :to
        and si.product.id in :productIds
      group by si.product.id
      """)
  List<ProductSalesQuantityProjection> sumSoldQuantities(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("from") Instant from,
      @Param("to") Instant to,
      @Param("productIds") List<UUID> productIds);

  @Query("""
      select
        si.product.id as productId,
        coalesce(sum(case when s.createdAt >= :from7 then si.quantity else 0 end), 0) as quantity7,
        coalesce(sum(case when s.createdAt >= :from14 then si.quantity else 0 end), 0) as quantity14,
        coalesce(sum(case when s.createdAt >= :from30 then si.quantity else 0 end), 0) as quantity30,
        coalesce(sum(case when s.createdAt >= :from90 then si.quantity else 0 end), 0) as quantity90,
        coalesce(sum(case when s.createdAt >= :from180 then si.quantity else 0 end), 0) as quantity180,
        coalesce(sum(si.quantity), 0) as quantity365
      from SaleItem si
      join si.sale s
      where s.account.id = :accountId
        and s.store.id = :storeId
        and s.status in (com.possaas.sales.SaleStatus.COMPLETED, com.possaas.sales.SaleStatus.PARTIALLY_RETURNED, com.possaas.sales.SaleStatus.REFUND)
        and s.createdAt >= :from365
        and s.createdAt <= :to
      group by si.product.id
      """)
  List<ProductDemandProjection> summarizeProductDemand(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("from7") Instant from7,
      @Param("from14") Instant from14,
      @Param("from30") Instant from30,
      @Param("from90") Instant from90,
      @Param("from180") Instant from180,
      @Param("from365") Instant from365,
      @Param("to") Instant to);

  @Query("""
      select coalesce(sum(s.total), 0)
      from Sale s
      where s.account.id = :accountId
        and s.store.id = :storeId
        and s.status = :status
        and s.createdAt >= :from
        and s.createdAt <= :to
      """)
  BigDecimal sumRevenue(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("status") SaleStatus status,
      @Param("from") Instant from,
      @Param("to") Instant to);

  @Query("""
      select coalesce(sum(s.costTotal), 0)
      from Sale s
      where s.account.id = :accountId
        and s.store.id = :storeId
        and s.status = :status
        and s.createdAt >= :from
        and s.createdAt <= :to
      """)
  BigDecimal sumCost(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("status") SaleStatus status,
      @Param("from") Instant from,
      @Param("to") Instant to);

  @Query("""
      select coalesce(sum(s.profit), 0)
      from Sale s
      where s.account.id = :accountId
        and s.store.id = :storeId
        and s.status = :status
        and s.createdAt >= :from
        and s.createdAt <= :to
      """)
  BigDecimal sumGrossProfit(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("status") SaleStatus status,
      @Param("from") Instant from,
      @Param("to") Instant to);

  @Query("""
      select count(s)
      from Sale s
      where s.account.id = :accountId
        and s.store.id = :storeId
        and s.status = :status
        and s.createdAt >= :from
        and s.createdAt <= :to
      """)
  long countSales(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("status") SaleStatus status,
      @Param("from") Instant from,
      @Param("to") Instant to);

  @Query("""
      select
        si.product.id as productId,
        si.nameSnapshot as name,
        sum(si.quantity) as quantity,
        sum(si.lineTotal) as revenue,
        sum(si.profit) as profit
      from SaleItem si
      join si.sale s
      where s.account.id = :accountId
        and s.store.id = :storeId
        and s.status in (com.possaas.sales.SaleStatus.COMPLETED, com.possaas.sales.SaleStatus.PARTIALLY_RETURNED, com.possaas.sales.SaleStatus.REFUND)
        and s.createdAt >= :from
        and s.createdAt <= :to
      group by si.product.id, si.nameSnapshot
      order by sum(si.lineTotal) desc
      """)
  List<TopProductProjection> findTopProducts(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("from") Instant from,
      @Param("to") Instant to,
      Pageable pageable);

  /** Была ли вообще хоть одна продажа в магазине — от этого зависит показ аналитики. */
  long countByAccountIdAndStoreId(UUID accountId, UUID storeId);
}
