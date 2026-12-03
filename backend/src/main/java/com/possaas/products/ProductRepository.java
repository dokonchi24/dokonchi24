package com.possaas.products;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProductRepository extends JpaRepository<Product, UUID> {

  List<Product> findByAccountIdAndStoreIdAndActiveTrueOrderByName(UUID accountId, UUID storeId);

  Optional<Product> findByIdAndAccountIdAndStoreId(UUID id, UUID accountId, UUID storeId);

  List<Product> findAllByIdInAndAccountIdAndStoreIdAndActiveTrue(
      List<UUID> ids,
      UUID accountId,
      UUID storeId);

  Optional<Product> findByAccountIdAndStoreIdAndBarcode(UUID accountId, UUID storeId, String barcode);

  boolean existsByAccountIdAndStoreIdAndBarcode(UUID accountId, UUID storeId, String barcode);

  long countByAccountIdAndActiveTrue(UUID accountId);

  /** Сколько деталей лежит на стеллаже — мешают его архивировать. */
  @Query("""
      select count(p)
      from Product p
      where p.account.id = :accountId
        and p.store.id = :storeId
        and p.rackId = :rackId
      """)
  long countStoredOnRack(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("rackId") UUID rackId);

  /** Сколько деталей окажется за границами уменьшенного стеллажа. */
  @Query("""
      select count(p)
      from Product p
      where p.account.id = :accountId
        and p.store.id = :storeId
        and p.rackId = :rackId
        and (p.level > :levels or p.cell > :cells)
      """)
  long countStoredOutsideBounds(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("rackId") UUID rackId,
      @Param("levels") short levels,
      @Param("cells") short cells);

  /**
   * Как этот штрихкод назвали в других магазинах. Самое частое название — первым.
   * Свой магазин исключаем: там товара с таким кодом ещё нет, иначе подсказка не нужна.
   */
  @Query("""
      select p.name
      from Product p
      where p.barcode = :barcode
        and p.active = true
        and p.store.id <> :storeId
      group by p.name
      order by count(p) desc, p.name
      """)
  List<String> findBarcodeNamesElsewhere(
      @Param("barcode") String barcode,
      @Param("storeId") UUID storeId);

  /** Сколько чужих магазинов знает этот штрихкод — показываем это числом рядом с подсказкой. */
  @Query("""
      select count(distinct p.store.id)
      from Product p
      where p.barcode = :barcode
        and p.active = true
        and p.store.id <> :storeId
      """)
  long countStoresWithBarcode(
      @Param("barcode") String barcode,
      @Param("storeId") UUID storeId);

  /** Сколько товаров в этом магазине — по этому числу меню решает, показывать ли разделы. */
  long countByAccountIdAndStoreIdAndActiveTrue(UUID accountId, UUID storeId);
}
