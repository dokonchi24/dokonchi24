package com.possaas.auth;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken, UUID> {

  Optional<PasswordResetToken> findByTokenHashAndUsedAtIsNullAndExpiresAtAfter(
      String tokenHash, Instant now);

  List<PasswordResetToken> findByUserIdAndUsedAtIsNull(UUID userId);

  long countByUserIdAndCreatedAtAfter(UUID userId, Instant since);
}
