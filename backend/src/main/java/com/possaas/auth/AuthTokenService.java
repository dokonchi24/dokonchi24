package com.possaas.auth;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.possaas.users.UserRole;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class AuthTokenService {

  private static final Logger log = LoggerFactory.getLogger(AuthTokenService.class);

  /** Дефолт из исходников — он публичный, поэтому в проде обязателен свой секрет. */
  static final String INSECURE_DEFAULT_SECRET = "dev-only-change-me";

  private static final Base64.Encoder ENCODER = Base64.getUrlEncoder().withoutPadding();
  private static final Base64.Decoder DECODER = Base64.getUrlDecoder();

  private final ObjectMapper objectMapper;
  private final byte[] secret;
  private final long ttlSeconds;

  public AuthTokenService(
      ObjectMapper objectMapper,
      @Value("${app.auth.token-secret:dev-only-change-me}") String secret,
      @Value("${app.auth.token-ttl-seconds:86400}") long ttlSeconds) {
    this.objectMapper = objectMapper;
    this.secret = secret.getBytes(StandardCharsets.UTF_8);
    this.ttlSeconds = ttlSeconds;
    if (INSECURE_DEFAULT_SECRET.equals(secret)) {
      log.error(
          "app.auth.token-secret не задан, подпись идёт публичным дефолтом из исходников. "
              + "Любой зарегистрированный пользователь может переподписать свой токен с "
              + "platformAdmin=true и получить доступ ко всем аккаунтам. "
              + "Задайте APP_AUTH_TOKEN_SECRET.");
    }
  }

  public String issue(AuthPrincipal principal) {
    try {
      Map<String, Object> payload = new LinkedHashMap<>();
      payload.put("userId", principal.userId().toString());
      payload.put("accountId", principal.accountId() == null ? null : principal.accountId().toString());
      payload.put("storeId", principal.storeId() == null ? null : principal.storeId().toString());
      payload.put("role", principal.role() == null ? null : principal.role().name());
      payload.put("email", principal.email());
      payload.put("platformAdmin", principal.platformAdmin());
      payload.put("authVersion", principal.authVersion());
      payload.put("assignedStoreId", principal.assignedStoreId() == null ? null : principal.assignedStoreId().toString());
      // payload.put("phone", principal.phone());  // SMS flow
      payload.put("exp", Instant.now().plusSeconds(ttlSeconds).getEpochSecond());

      String body = ENCODER.encodeToString(objectMapper.writeValueAsBytes(payload));
      String signature = sign(body);
      return body + "." + signature;
    } catch (Exception e) {
      throw new IllegalStateException("Failed to issue auth token", e);
    }
  }

  public Optional<AuthPrincipal> parse(String token) {
    try {
      String[] parts = token.split("\\.");
      if (parts.length != 2) {
        return Optional.empty();
      }
      String expectedSignature = sign(parts[0]);
      if (!constantTimeEquals(expectedSignature, parts[1])) {
        return Optional.empty();
      }

      Map<String, Object> payload = objectMapper.readValue(
          DECODER.decode(parts[0]),
          new TypeReference<Map<String, Object>>() {});
      long exp = Number.class.cast(payload.get("exp")).longValue();
      if (Instant.now().getEpochSecond() > exp) {
        return Optional.empty();
      }

      UUID accountId = payload.get("accountId") == null ? null : UUID.fromString(String.valueOf(payload.get("accountId")));
      UUID storeId = payload.get("storeId") == null ? null : UUID.fromString(String.valueOf(payload.get("storeId")));
      UserRole role = payload.get("role") == null ? null : UserRole.valueOf(String.valueOf(payload.get("role")));
      boolean platformAdmin = Boolean.TRUE.equals(payload.get("platformAdmin"));
      int authVersion = payload.get("authVersion") instanceof Number number ? number.intValue() : 0;
      UUID assignedStoreId = payload.get("assignedStoreId") == null
          ? null : UUID.fromString(String.valueOf(payload.get("assignedStoreId")));
      return Optional.of(new AuthPrincipal(
          UUID.fromString(String.valueOf(payload.get("userId"))),
          accountId,
          storeId,
          role,
          String.valueOf(payload.get("email")),
          platformAdmin,
          authVersion,
          assignedStoreId));
    } catch (Exception e) {
      return Optional.empty();
    }
  }

  private String sign(String body) throws Exception {
    Mac mac = Mac.getInstance("HmacSHA256");
    mac.init(new SecretKeySpec(secret, "HmacSHA256"));
    return ENCODER.encodeToString(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)));
  }

  private boolean constantTimeEquals(String left, String right) {
    byte[] a = left.getBytes(StandardCharsets.UTF_8);
    byte[] b = right.getBytes(StandardCharsets.UTF_8);
    if (a.length != b.length) {
      return false;
    }
    int result = 0;
    for (int i = 0; i < a.length; i++) {
      result |= a[i] ^ b[i];
    }
    return result == 0;
  }
}
