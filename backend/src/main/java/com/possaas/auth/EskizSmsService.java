package com.possaas.auth;

import java.util.Map;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicReference;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestTemplate;

@Service
@ConditionalOnProperty(name = "app.eskiz.enabled", havingValue = "true")
public class EskizSmsService implements SmsService {

  private static final Logger log = LoggerFactory.getLogger(EskizSmsService.class);
  private static final String BASE = "https://notify.eskiz.uz/api";

  private final String email;
  private final String password;
  private final String from;
  private final RestTemplate rest;
  private final AtomicReference<String> token = new AtomicReference<>();

  public EskizSmsService(
      @Value("${app.eskiz.email}") String email,
      @Value("${app.eskiz.password}") String password,
      @Value("${app.eskiz.from:4546}") String from) {
    this.email = email;
    this.password = password;
    this.from = from;
    if (email.isBlank() || password.isBlank() || from.isBlank()) {
      throw new IllegalStateException("ESKIZ_EMAIL, ESKIZ_PASSWORD and ESKIZ_FROM are required when Eskiz is enabled");
    }
    SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
    requestFactory.setConnectTimeout(Duration.ofSeconds(5));
    requestFactory.setReadTimeout(Duration.ofSeconds(10));
    this.rest = new RestTemplate(requestFactory);
    log.info("Eskiz SMS activated — email={}, from={}", email, from);
  }

  @Override
  public void sendOtp(String phone, String code) {
    // Eskiz test mode allows only: "Bu Eskiz dan test" / "Это тест от Eskiz" / "This is test from Eskiz"
    // Switch to real OTP message after account is approved in Eskiz dashboard
    String message = "Bu Eskiz dan test";
    String normalized = phone.startsWith("+") ? phone.substring(1) : phone;

    if (token.get() == null) login();

    try {
      doSend(normalized, message);
    } catch (EskizUnauthorizedException e) {
      login();
      doSend(normalized, message);
    }
  }

  @Override
  public void sendMessage(String phone, String message) {
    String normalized = phone.startsWith("+") ? phone.substring(1) : phone;
    if (token.get() == null) login();
    try {
      doSend(normalized, message);
    } catch (EskizUnauthorizedException e) {
      login();
      doSend(normalized, message);
    }
  }

  @Override
  public boolean isLive() {
    return true;
  }

  @SuppressWarnings("unchecked")
  private void login() {
    HttpHeaders headers = new HttpHeaders();
    headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

    MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
    body.add("email", email);
    body.add("password", password);

    log.debug("Eskiz login — email={}", email);

    Map<String, Object> res = rest.postForObject(
        BASE + "/auth/login",
        new HttpEntity<>(body, headers),
        Map.class);

    if (res == null || res.get("data") == null) {
      throw new RuntimeException("Eskiz login: пустой ответ");
    }
    Map<String, Object> data = (Map<String, Object>) res.get("data");
    String t = (String) data.get("token");
    if (t == null || t.isBlank()) {
      throw new RuntimeException("Eskiz login: токен не получен");
    }
    token.set(t);
    log.info("Eskiz token получен");
  }

  @SuppressWarnings("unchecked")
  private void doSend(String phone, String message) {
    HttpHeaders headers = new HttpHeaders();
    headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
    headers.setBearerAuth(token.get());

    MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
    body.add("mobile_phone", phone);
    body.add("message", message);
    body.add("from", from);

    try {
      Map<String, Object> res = rest.postForObject(
          BASE + "/message/sms/send",
          new HttpEntity<>(body, headers),
          Map.class);
      if (res == null || !"success".equalsIgnoreCase(String.valueOf(res.get("status")))) {
        throw new RuntimeException("Eskiz rejected SMS: " + (res == null ? "empty response" : res.get("message")));
      }
      log.info("Eskiz SMS отправлен на {} — status: {}", phone, res != null ? res.get("status") : "?");
    } catch (HttpClientErrorException.Unauthorized e) {
      throw new EskizUnauthorizedException();
    }
  }

  static class EskizUnauthorizedException extends RuntimeException {
    EskizUnauthorizedException() { super("Eskiz token expired"); }
  }
}
