package com.possaas.sales;

import com.possaas.growth.GrowthProductProjection;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SaleItemRepository extends JpaRepository<SaleItem, UUID> {

  @Query("""
      select
        si.product.id as productId,
        si.product.name as name,
        coalesce(sum(case when s.createdAt >= :currentFrom then si.quantity else 0 end), 0) as currentQuantity,
        coalesce(sum(case when s.createdAt < :currentFrom then si.quantity else 0 end), 0) as previousQuantity,
        coalesce(sum(case when s.createdAt >= :currentFrom then si.lineTotal else 0 end), 0) as currentRevenue,
        coalesce(sum(case when s.createdAt < :currentFrom then si.lineTotal else 0 end), 0) as previousRevenue,
        coalesce(sum(case when s.createdAt >= :currentFrom then si.profit else 0 end), 0) as currentProfit
      from SaleItem si
      join si.sale s
      where s.account.id = :accountId
        and s.store.id = :storeId
        and s.status in (com.possaas.sales.SaleStatus.COMPLETED, com.possaas.sales.SaleStatus.PARTIALLY_RETURNED, com.possaas.sales.SaleStatus.REFUND)
        and s.createdAt >= :previousFrom
        and s.createdAt <= :to
      group by si.product.id, si.product.name
      """)
  List<GrowthProductProjection> summarizeGrowthProducts(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("previousFrom") Instant previousFrom,
      @Param("currentFrom") Instant currentFrom,
      @Param("to") Instant to);
}
