package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.possaas.auth.PasswordResetMailService;
import java.net.URI;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@ActiveProfiles("test")
@AutoConfigureMockMvc
@SpringBootTest
@Import(PasswordResetIntegrationTests.MailTestConfiguration.class)
class PasswordResetIntegrationTests {

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private ObjectMapper objectMapper;

  @Autowired
  private CapturingMailService mailService;

  @Test
  void resetsPasswordOnceAndRevokesExistingSessions() throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", """
        {
          "accountName":"Password Reset Retail",
          "storeName":"Main Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Reset Owner",
          "email":"password-reset-owner@example.com",
          "password":"old-password"
        }
        """, 201);
    String oldToken = auth.get("token").asText();
    String accountId = auth.get("accountId").asText();
    String storeId = auth.get("storeId").asText();

    JsonNode accepted = postJson("/api/auth/forgot-password", """
        {"email":"password-reset-owner@example.com","language":"ru"}
        """, 200);
    assertThat(accepted.get("accepted").asBoolean()).isTrue();
    assertThat(accepted.get("message").asText()).doesNotContain("password-reset-owner@example.com");

    String resetLink = mailService.lastLink.get();
    assertThat(resetLink).startsWith("https://dokonchi24.uz/reset-password?token=");
    String rawToken = URI.create(resetLink).getRawQuery().substring("token=".length());

    JsonNode reset = postJson("/api/auth/reset-password", """
        {"token":"%s","password":"new-password-123"}
        """.formatted(rawToken), 200);
    assertThat(reset.get("reset").asBoolean()).isTrue();

    // A reset link is one-time only.
    postJson("/api/auth/reset-password", """
        {"token":"%s","password":"another-password"}
        """.formatted(rawToken), 400);

    // Password reset revokes JWTs issued before the reset.
    mockMvc.perform(get("/api/accounts/" + accountId + "/stores/" + storeId + "/products")
            .header("Authorization", "Bearer " + oldToken))
        .andExpect(status().isUnauthorized());

    postJson("/api/auth/login", """
        {"email":"password-reset-owner@example.com","password":"old-password"}
        """, 401);
    JsonNode newAuth = postJson("/api/auth/login", """
        {"email":"password-reset-owner@example.com","password":"new-password-123"}
        """, 200);
    assertThat(newAuth.get("token").asText()).isNotBlank();
  }

  @Test
  void unknownEmailGetsTheSameGenericResponse() throws Exception {
    mailService.lastLink.set(null);
    JsonNode accepted = postJson("/api/auth/forgot-password", """
        {"email":"missing-user@example.com","language":"en"}
        """, 200);
    assertThat(accepted.get("accepted").asBoolean()).isTrue();
    assertThat(mailService.lastLink.get()).isNull();
  }

  private JsonNode postJson(String path, String body, int expectedStatus) throws Exception {
    String response = mockMvc.perform(post(path)
            .contentType(MediaType.APPLICATION_JSON)
            .content(body))
        .andExpect(status().is(expectedStatus))
        .andReturn()
        .getResponse()
        .getContentAsString();
    return objectMapper.readTree(response);
  }

  @TestConfiguration
  static class MailTestConfiguration {

    @Bean
    @Primary
    CapturingMailService capturingMailService() {
      return new CapturingMailService();
    }
  }

  static class CapturingMailService implements PasswordResetMailService {
    private final AtomicReference<String> lastLink = new AtomicReference<>();

    @Override
    public boolean isConfigured() {
      return true;
    }

    @Override
    public void sendResetLink(String email, String name, String resetLink, String language) {
      lastLink.set(resetLink);
    }
  }
}
