package com.possaas.buyers;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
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

/**
 * Токен покупателя. Схема та же, что у AuthTokenService (base64(payload).base64(HMAC)),
 * но секрет и полезная нагрузка отдельные: покупатель — не сотрудник, у него нет
 * ни аккаунта, ни магазина, ни роли, и его токен не должен открывать кабинет.
 */
@Service
public class BuyerTokenService {

  private static final Logger log = LoggerFactory.getLogger(BuyerTokenService.class);

  /** Дефолт из исходников — он публичный, поэтому в проде обязателен свой секрет. */
  static final String INSECURE_DEFAULT_SECRET = "dev-only-change-me-buyer";

  private static final Base64.Encoder ENCODER = Base64.getUrlEncoder().withoutPadding();
  private static final Base64.Decoder DECODER = Base64.getUrlDecoder();

  private final ObjectMapper objectMapper;
  private final byte[] secret;
  private final long ttlSeconds;

  public BuyerTokenService(
      ObjectMapper objectMapper,
      @Value("${app.buyer.token-secret:dev-only-change-me-buyer}") String secret,
      @Value("${app.buyer.token-ttl-seconds:2592000}") long ttlSeconds) {
    this.objectMapper = objectMapper;
    this.secret = secret.getBytes(StandardCharsets.UTF_8);
    this.ttlSeconds = ttlSeconds;
    if (INSECURE_DEFAULT_SECRET.equals(secret)) {
      log.error(
          "app.buyer.token-secret не задан, подпись идёт публичным дефолтом из исходников. "
              + "Чужую сессию покупателя можно подделать. Задайте APP_BUYER_TOKEN_SECRET.");
    }
  }

  public String issue(AppBuyer buyer) {
    try {
      Map<String, Object> payload = new LinkedHashMap<>();
      payload.put("buyerId", buyer.getId().toString());
      payload.put("phone", buyer.getPhone());
      payload.put("exp", Instant.now().plusSeconds(ttlSeconds).getEpochSecond());
      String body = ENCODER.encodeToString(objectMapper.writeValueAsBytes(payload));
      return body + "." + sign(body);
    } catch (Exception e) {
      throw new IllegalStateException("Failed to issue buyer token", e);
    }
  }

  public Optional<UUID> parseBuyerId(String token) {
    if (token == null || token.isBlank()) {
      return Optional.empty();
    }
    try {
      String[] parts = token.split("\\.");
      if (parts.length != 2 || !constantTimeEquals(sign(parts[0]), parts[1])) {
        return Optional.empty();
      }
      Map<String, Object> payload = objectMapper.readValue(
          DECODER.decode(parts[0]), new TypeReference<Map<String, Object>>() {});
      long exp = Number.class.cast(payload.get("exp")).longValue();
      if (Instant.now().getEpochSecond() > exp) {
        return Optional.empty();
      }
      return Optional.of(UUID.fromString(String.valueOf(payload.get("buyerId"))));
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
