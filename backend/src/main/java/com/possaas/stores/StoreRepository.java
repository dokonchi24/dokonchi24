package com.possaas.stores;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StoreRepository extends JpaRepository<Store, UUID> {

  List<Store> findByAccountIdOrderByName(UUID accountId);

  Optional<Store> findByIdAndAccountId(UUID id, UUID accountId);

  Optional<Store> findFirstByAccountIdOrderByCreatedAtAsc(UUID accountId);

  long countByAccountId(UUID accountId);
}
