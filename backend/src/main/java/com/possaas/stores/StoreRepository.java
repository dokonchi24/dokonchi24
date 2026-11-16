package com.possaas.stores;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StoreRepository extends JpaRepository<Store, UUID> {

  List<Store> findByAccountIdOrderByName(UUID accountId);

  List<Store> findByAccountIdAndStatusOrderByName(UUID accountId, String status);

  Optional<Store> findByIdAndAccountId(UUID id, UUID accountId);

  Optional<Store> findFirstByAccountIdOrderByCreatedAtAsc(UUID accountId);

  Optional<Store> findFirstByAccountIdAndStatusOrderByCreatedAtAsc(UUID accountId, String status);

  boolean existsByIdAndStatusIgnoreCase(UUID id, String status);

  long countByAccountId(UUID accountId);

  long countByAccountIdAndStatus(UUID accountId, String status);

  long countByStatus(String status);

  long countByCreatedAtAfter(java.time.Instant moment);

  /** Магазины, открытые владельцем для показа в приложении. */
  java.util.List<Store> findByPublicVisibleTrueAndStatusIgnoreCase(String status);
}
