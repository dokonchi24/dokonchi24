package com.possaas.platform;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PlatformStoreNicknameRepository extends JpaRepository<PlatformStoreNickname, UUID> {
  Optional<PlatformStoreNickname> findByAdminUserIdAndStoreId(UUID adminUserId, UUID storeId);

  @EntityGraph(attributePaths = "store")
  List<PlatformStoreNickname> findByAdminUserIdAndStoreAccountId(UUID adminUserId, UUID accountId);
}
