package com.possaas.buyers;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AppBuyerRepository extends JpaRepository<AppBuyer, UUID> {

  Optional<AppBuyer> findByPhone(String phone);

  /** Касса находит покупателя по отсканированному коду. */
  Optional<AppBuyer> findByCode(String code);

  boolean existsByCode(String code);
}
