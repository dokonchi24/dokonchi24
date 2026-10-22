package com.possaas.users;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MembershipRepository extends JpaRepository<Membership, UUID> {

  @EntityGraph(attributePaths = {"account", "store", "user"})
  List<Membership> findByUserId(UUID userId);

  @EntityGraph(attributePaths = {"account", "store", "user"})
  List<Membership> findByAccountIdOrderByCreatedAtDesc(UUID accountId);

  Optional<Membership> findByAccountIdAndUserIdAndStoreId(UUID accountId, UUID userId, UUID storeId);

  Optional<Membership> findByAccountIdAndUserIdAndStoreIsNull(UUID accountId, UUID userId);

  @EntityGraph(attributePaths = {"account", "store", "user"})
  Optional<Membership> findFirstByUserEmailIgnoreCaseOrderByCreatedAtAsc(String email);

  @EntityGraph(attributePaths = {"account", "store", "user"})
  Optional<Membership> findFirstByUserIdOrderByCreatedAtAsc(UUID userId);

  @EntityGraph(attributePaths = {"account", "store", "user"})
  Optional<Membership> findFirstByAccountIdAndRole(UUID accountId, UserRole role);

  @EntityGraph(attributePaths = {"account", "store", "user"})
  Optional<Membership> findByIdAndAccountId(UUID id, UUID accountId);

  long countByAccountId(UUID accountId);

  long countByCreatedAtAfter(java.time.Instant moment);
}
