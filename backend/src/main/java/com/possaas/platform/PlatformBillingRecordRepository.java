package com.possaas.platform;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlatformBillingRecordRepository extends JpaRepository<PlatformBillingRecord, UUID> {
  List<PlatformBillingRecord> findByAccountIdOrderByCreatedAtDesc(UUID accountId);
}
