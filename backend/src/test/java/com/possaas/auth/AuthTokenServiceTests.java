package com.possaas.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.possaas.users.UserRole;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class AuthTokenServiceTests {

  private final AuthTokenService tokenService = new AuthTokenService(
      new ObjectMapper(),
      "test-secret",
      3600);

  @Test
  void parsesIssuedToken() {
    UUID storeId = UUID.randomUUID();
    AuthPrincipal principal = new AuthPrincipal(
        UUID.randomUUID(),
        UUID.randomUUID(),
        storeId,
        UserRole.MANAGER,
        "admin@example.com",
        false,
        2,
        storeId);

    Optional<AuthPrincipal> parsed = tokenService.parse(tokenService.issue(principal));

    assertThat(parsed).contains(principal);
  }

  @Test
  void rejectsTamperedToken() {
    AuthPrincipal principal = new AuthPrincipal(
        UUID.randomUUID(),
        UUID.randomUUID(),
        null,
        UserRole.OWNER,
        "owner@example.com",
        false,
        0,
        null);

    String token = tokenService.issue(principal);
    String tampered = token.substring(0, token.length() - 2) + "xx";

    assertThat(tokenService.parse(tampered)).isEmpty();
  }
}
