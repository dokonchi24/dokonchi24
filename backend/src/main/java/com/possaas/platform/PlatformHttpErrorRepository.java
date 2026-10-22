package com.possaas.platform;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlatformHttpErrorRepository extends JpaRepository<PlatformHttpError, UUID> {
  List<PlatformHttpError> findAllByOrderByCreatedAtDesc(Pageable pageable);
  long countByCreatedAtAfter(Instant after);
}
