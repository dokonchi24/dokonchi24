package com.possaas.inventory;

import com.possaas.analytics.LowStockProjection;
import com.possaas.products.ProductType;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface InventoryRepository extends JpaRepository<Inventory, UUID> {

  @Query("select coalesce(sum(i.quantity), 0) from Inventory i where i.account.id = :accountId")
  BigDecimal sumQuantityByAccountId(@Param("accountId") UUID accountId);

  @Query("""
      select i
      from Inventory i
      join fetch i.product p
      where i.account.id = :accountId and i.store.id = :storeId
      order by p.name
      """)
  List<Inventory> findStoreInventory(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId);

  @Query("""
      select i
      from Inventory i
      join fetch i.product p
      where i.account.id = :accountId
        and i.store.id = :storeId
        and p.active = true
        and p.quickAccess = true
      order by p.name
      """)
  List<Inventory> findQuickAccessInventory(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId);

  @Query("""
      select i
      from Inventory i
      join fetch i.product p
      where i.account.id = :accountId
        and i.store.id = :storeId
        and p.active = true
        and (
          lower(p.name) like lower(concat('%', :query, '%'))
          or lower(coalesce(p.barcode, '')) like lower(concat('%', :query, '%'))
          or lower(coalesce(p.brand, '')) like lower(concat('%', :query, '%'))
          or lower(coalesce(p.partNumber, '')) like lower(concat('%', :query, '%'))
          or lower(coalesce(p.fitment, '')) like lower(concat('%', :query, '%'))
          or (:normalized <> '' and exists (
            select pn.id from PartNumber pn
            where pn.product = p and pn.numberNorm like concat('%', :normalized, '%')
          ))
        )
      order by
        case when p.barcode = :query then 0 when lower(p.name) = lower(:query) then 1 else 2 end,
        p.name
      """)
  List<Inventory> searchPosInventory(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("query") String query,
      @Param("normalized") String normalized,
      Pageable pageable);

  @Query(
      value = """
          select i
          from Inventory i
          join fetch i.product p
          where i.account.id = :accountId
            and i.store.id = :storeId
            and p.active = true
            and (:query = '' or
              lower(p.name) like lower(concat('%', :query, '%')) or
              lower(coalesce(p.barcode, '')) like lower(concat('%', :query, '%')) or
              lower(coalesce(p.brand, '')) like lower(concat('%', :query, '%')) or
              lower(coalesce(p.partNumber, '')) like lower(concat('%', :query, '%')))
            and (:mode <> 'QUICK' or p.quickAccess = true)
            and (:mode <> 'NO_BARCODE' or p.barcode is null or p.barcode = '')
          order by p.name
          """,
      countQuery = """
          select count(i)
          from Inventory i
          join i.product p
          where i.account.id = :accountId
            and i.store.id = :storeId
            and p.active = true
            and (:query = '' or
              lower(p.name) like lower(concat('%', :query, '%')) or
              lower(coalesce(p.barcode, '')) like lower(concat('%', :query, '%')) or
              lower(coalesce(p.brand, '')) like lower(concat('%', :query, '%')) or
              lower(coalesce(p.partNumber, '')) like lower(concat('%', :query, '%')))
            and (:mode <> 'QUICK' or p.quickAccess = true)
            and (:mode <> 'NO_BARCODE' or p.barcode is null or p.barcode = '')
          """)
  Page<Inventory> findProductCatalogPage(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("query") String query,
      @Param("mode") String mode,
      Pageable pageable);

  @Query(
      value = """
          select i
          from Inventory i
          join fetch i.product p
          where i.account.id = :accountId
            and i.store.id = :storeId
            and p.active = true
            and ((p.productType = :pieceType and i.quantity <= :pieceThreshold)
              or (p.productType = :weightType and i.quantity <= :weightThreshold))
          order by
            case when i.quantity <= 0 then 0
              when p.productType = :pieceType and i.quantity <= :pieceCritical then 1
              else 2 end,
            i.quantity,
            p.name
          """,
      countQuery = """
          select count(i)
          from Inventory i
          join i.product p
          where i.account.id = :accountId
            and i.store.id = :storeId
            and p.active = true
            and ((p.productType = :pieceType and i.quantity <= :pieceThreshold)
              or (p.productType = :weightType and i.quantity <= :weightThreshold))
          """)
  Page<Inventory> findPurchaseCandidates(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("pieceType") ProductType pieceType,
      @Param("weightType") ProductType weightType,
      @Param("pieceThreshold") BigDecimal pieceThreshold,
      @Param("weightThreshold") BigDecimal weightThreshold,
      @Param("pieceCritical") BigDecimal pieceCritical,
      Pageable pageable);

  Optional<Inventory> findByAccountIdAndStoreIdAndProductId(UUID accountId, UUID storeId, UUID productId);

  Optional<Inventory> findByAccountIdAndStoreIdAndProductBarcodeAndProductActiveTrue(
      UUID accountId,
      UUID storeId,
      String barcode);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("""
      select i
      from Inventory i
      where i.account.id = :accountId and i.store.id = :storeId and i.product.id = :productId
      """)
  Optional<Inventory> lockInventory(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("productId") UUID productId);

  @Query("""
      select
        p.id as productId,
        p.barcode as barcode,
        p.name as name,
        p.purchasePrice as purchasePrice,
        p.salePrice as salePrice,
        i.quantity as quantity
      from Inventory i
      join i.product p
      where i.account.id = :accountId
        and i.store.id = :storeId
        and p.active = true
        and i.quantity <= :threshold
      order by i.quantity, p.name
      """)
  List<LowStockProjection> findLowStock(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("threshold") BigDecimal threshold,
      Pageable pageable);

  @Query("""
      select count(*)
      from Inventory i
      join i.product p
      where i.account.id = :accountId
        and i.store.id = :storeId
        and p.active = true
        and i.quantity <= :threshold
      """)
  long countLowStock(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("threshold") BigDecimal threshold);

  // ---- движок AUTO_PARTS: поиск по артикулу и аналоги ----

  /** Точное совпадение по нормализованному артикулу самого товара. */
  @Query("""
      select i
      from Inventory i
      join fetch i.product p
      where i.account.id = :accountId
        and i.store.id = :storeId
        and p.active = true
        and p.partNumberNorm = :normalized
      order by p.name
      """)
  List<Inventory> findByExactPartNumberNorm(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("normalized") String normalized,
      Pageable pageable);

  /** Точное совпадение по нормализованному кросс-номеру (аналогу). */
  @Query("""
      select i
      from Inventory i
      join fetch i.product p
      where i.account.id = :accountId
        and i.store.id = :storeId
        and p.active = true
        and exists (
          select pn.id from PartNumber pn
          where pn.product = p and pn.numberNorm = :normalized
        )
      order by p.name
      """)
  List<Inventory> findByCrossNumberNorm(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("normalized") String normalized,
      Pageable pageable);

  /** Свободный текстовый поиск по названию, бренду, артикулу и применимости. */
  @Query("""
      select i
      from Inventory i
      join fetch i.product p
      where i.account.id = :accountId
        and i.store.id = :storeId
        and p.active = true
        and (
          lower(p.name) like lower(concat('%', :query, '%'))
          or lower(coalesce(p.brand, '')) like lower(concat('%', :query, '%'))
          or lower(coalesce(p.partNumber, '')) like lower(concat('%', :query, '%'))
          or lower(coalesce(p.fitment, '')) like lower(concat('%', :query, '%'))
          or (:normalized <> '' and coalesce(p.partNumberNorm, '') like concat('%', :normalized, '%'))
          or (:normalized <> '' and exists (
            select pn.id from PartNumber pn
            where pn.product = p and pn.numberNorm like concat('%', :normalized, '%')
          ))
        )
      order by p.name
      """)
  List<Inventory> searchPartsText(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("query") String query,
      @Param("normalized") String normalized,
      Pageable pageable);

  /** Аналоги: активные товары того же магазина с общим нормализованным номером. */
  @Query("""
      select i
      from Inventory i
      join fetch i.product p
      where i.account.id = :accountId
        and i.store.id = :storeId
        and p.active = true
        and p.id <> :excludeProductId
        and (
          p.partNumberNorm in :norms
          or exists (
            select pn.id from PartNumber pn
            where pn.product = p and pn.numberNorm in :norms
          )
        )
      order by p.name
      """)
  List<Inventory> findAnalogs(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("excludeProductId") UUID excludeProductId,
      @Param("norms") java.util.Collection<String> norms);

  /**
   * Что чаще всего покупают в публичных магазинах поблизости.
   * Считается по уже проданному, поэтому витрину не нужно наполнять руками.
   */
  @Query("""
      select lower(p.name) as name, sum(si.quantity) as sold
      from SaleItem si
        join si.product p
        join si.store s
      where s.publicVisible = true
        and upper(s.status) = 'ACTIVE'
        and p.active = true
        and (:minLat is null or (s.latitude between :minLat and :maxLat))
        and (:minLon is null or (s.longitude between :minLon and :maxLon))
      group by lower(p.name)
      order by sum(si.quantity) desc
      """)
  List<Object[]> findPopularNames(
      @Param("minLat") BigDecimal minLat,
      @Param("maxLat") BigDecimal maxLat,
      @Param("minLon") BigDecimal minLon,
      @Param("maxLon") BigDecimal maxLon,
      Pageable pageable);

  /** Где эти товары есть в наличии сейчас — для цены «от» и числа магазинов. */
  @Query("""
      select i
      from Inventory i
        join fetch i.product p
        join fetch i.store s
      where s.publicVisible = true
        and upper(s.status) = 'ACTIVE'
        and p.active = true
        and i.quantity > 0
        and lower(p.name) in :names
        and (:minLat is null or (s.latitude between :minLat and :maxLat))
        and (:minLon is null or (s.longitude between :minLon and :maxLon))
      """)
  List<Inventory> findOffersForNames(
      @Param("names") java.util.Collection<String> names,
      @Param("minLat") BigDecimal minLat,
      @Param("maxLat") BigDecimal maxLat,
      @Param("minLon") BigDecimal minLon,
      @Param("maxLon") BigDecimal maxLon);

  /**
   * Поиск товара по всем публичным магазинам: покупатель пишет «non» и видит,
   * где он есть в наличии. Рамка по координатам отсекает далёкие магазины
   * до того, как считать расстояние; без координат рамка не применяется.
   */
  @Query("""
      select i
      from Inventory i
      join fetch i.product p
      join fetch i.store s
      where s.publicVisible = true
        and upper(s.status) = 'ACTIVE'
        and p.active = true
        and i.quantity > 0
        and (:query = '' or
          lower(p.name) like lower(concat('%', :query, '%')) or
          lower(coalesce(p.barcode, '')) like lower(concat('%', :query, '%')) or
          lower(coalesce(p.brand, '')) like lower(concat('%', :query, '%')) or
          lower(coalesce(p.partNumber, '')) like lower(concat('%', :query, '%')))
        and (:minLat is null or (s.latitude between :minLat and :maxLat))
        and (:minLon is null or (s.longitude between :minLon and :maxLon))
      order by p.name
      """)
  List<Inventory> searchPublicCatalog(
      @Param("query") String query,
      @Param("minLat") BigDecimal minLat,
      @Param("maxLat") BigDecimal maxLat,
      @Param("minLon") BigDecimal minLon,
      @Param("maxLon") BigDecimal maxLon,
      Pageable pageable);
}
