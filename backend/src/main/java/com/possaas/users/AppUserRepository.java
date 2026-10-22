package com.possaas.users;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AppUserRepository extends JpaRepository<AppUser, UUID> {

  Optional<AppUser> findByEmailIgnoreCase(String email);

  boolean existsByEmailIgnoreCase(String email);

  Optional<AppUser> findByPhone(String phone);

  boolean existsByPhone(String phone);

  boolean existsByIdAndAuthVersionAndActiveTrue(UUID id, int authVersion);
}
