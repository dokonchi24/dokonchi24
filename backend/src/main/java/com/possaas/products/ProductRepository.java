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
}
