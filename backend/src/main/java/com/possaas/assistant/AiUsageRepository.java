package com.possaas.assistant;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AiUsageRepository extends JpaRepository<AiUsageRecord, UUID> {

  long countByAccountIdAndStoreIdAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
      UUID accountId,
      UUID storeId,
      Instant from,
      Instant to);

  List<AiUsageRecord> findByAccountIdAndStoreIdAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
      UUID accountId,
      UUID storeId,
      Instant from,
      Instant to);
}

