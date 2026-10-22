package com.possaas.storage;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StorageRackRepository extends JpaRepository<StorageRack, UUID> {

  List<StorageRack> findByAccountIdAndStoreIdAndActiveTrueOrderBySortOrderAscCodeAsc(UUID accountId, UUID storeId);

  Optional<StorageRack> findByIdAndAccountIdAndStoreId(UUID id, UUID accountId, UUID storeId);

  /** Активные стеллажи одного магазина для всей выдачи — по одному на строку не ходим. */
  List<StorageRack> findByAccountIdAndStoreIdAndActiveTrueAndIdIn(
      UUID accountId,
      UUID storeId,
      Collection<UUID> ids);

  @Query("""
      select count(r) > 0
      from StorageRack r
      where r.account.id = :accountId
        and r.store.id = :storeId
        and lower(r.code) = lower(:code)
        and (:excludeId is null or r.id <> :excludeId)
      """)
  boolean existsByCode(
      @Param("accountId") UUID accountId,
      @Param("storeId") UUID storeId,
      @Param("code") String code,
      @Param("excludeId") UUID excludeId);
}
