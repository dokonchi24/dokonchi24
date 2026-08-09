package com.possaas.auth;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OtpCodeRepository extends JpaRepository<OtpCode, UUID> {

  Optional<OtpCode> findTopByPhoneAndUsedFalseAndExpiresAtAfterOrderByCreatedAtDesc(
      String phone, Instant now);

  boolean existsByPhoneAndCreatedAtAfter(String phone, Instant since);
}
