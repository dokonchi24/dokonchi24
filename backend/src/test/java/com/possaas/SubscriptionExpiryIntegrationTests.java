package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.possaas.billing.SubscriptionService;
import com.possaas.users.AppUser;
import com.possaas.users.AppUserRepository;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@ActiveProfiles("test")
@AutoConfigureMockMvc
@SpringBootTest
class SubscriptionExpiryIntegrationTests {

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private ObjectMapper objectMapper;

  @Autowired
  private AppUserRepository userRepository;

  @Autowired
  private PasswordEncoder passwordEncoder;

  @Autowired
  private SubscriptionService subscriptionService;

  private String adminToken;

  @BeforeEach
  void loginPlatformAdmin() throws Exception {
    if (userRepository.findByEmailIgnoreCase("expiry-admin@example.com").isEmpty()) {
      AppUser admin = new AppUser();
      admin.setEmail("expiry-admin@example.com");
      admin.setName("Expiry Admin");
      admin.setPasswordHash(passwordEncoder.encode("change-me-12345"));
      admin.setPlatformAdmin(true);
      userRepository.save(admin);
    }
    adminToken = postJson("/api/auth/login", null, """
        {"email":"expiry-admin@example.com","password":"change-me-12345"}
        """, 200).get("token").asText();
  }

  @Test
  void expiredProAccountIsDowngradedAndLogged() throws Exception {
    String accountId = registerAccount("Expired Retail", "expired-owner@example.com");
    LocalDate yesterday = SubscriptionService.today().minusDays(1);

    JsonNode upgraded = patchPlan(accountId, "PRO", yesterday.toString());
    assertThat(upgraded.get("plan").asText()).isEqualTo("PRO");
    assertThat(upgraded.get("paidUntil").asText()).isEqualTo(yesterday.toString());

    assertThat(subscriptionService.downgradeExpired()).isPositive();

    JsonNode after = getJson("/api/platform/accounts/" + accountId, adminToken, 200).get("account");
    assertThat(after.get("plan").asText()).isEqualTo("FREE");

    JsonNode audit = getJson("/api/platform/audit?accountId=" + accountId, adminToken, 200);
    JsonNode expiryEntry = null;
    for (JsonNode entry : audit.get("items")) {
      if ("ACCOUNT_PLAN_EXPIRED".equals(entry.get("action").asText())) {
        expiryEntry = entry;
      }
    }
    assertThat(expiryEntry).isNotNull();
    assertThat(expiryEntry.get("actorEmail").asText()).isEqualTo("system");
    assertThat(expiryEntry.get("description").asText()).contains(yesterday.toString());
  }

  @Test
  void openEndedProSubscriptionIsNeverDowngraded() throws Exception {
    String accountId = registerAccount("Lifetime Retail", "lifetime-owner@example.com");

    JsonNode upgraded = patchPlan(accountId, "PRO", null);
    assertThat(upgraded.get("plan").asText()).isEqualTo("PRO");
    assertThat(upgraded.get("paidUntil").isNull()).isTrue();

    subscriptionService.downgradeExpired();

    assertThat(getJson("/api/platform/accounts/" + accountId, adminToken, 200)
        .get("account").get("plan").asText()).isEqualTo("PRO");
  }

  @Test
  void futureSubscriptionSurvivesAndReachesTheTenantSession() throws Exception {
    String accountId = registerAccount("Paid Retail", "paid-owner@example.com");
    LocalDate nextMonth = SubscriptionService.today().plusDays(30);

    patchPlan(accountId, "PRO", nextMonth.toString());
    subscriptionService.downgradeExpired();

    JsonNode ownerAuth = postJson("/api/auth/login", null, """
        {"email":"paid-owner@example.com","password":"change-me-12345"}
        """, 200);
    assertThat(ownerAuth.get("plan").asText()).isEqualTo("PRO");
    assertThat(ownerAuth.get("paidUntil").asText()).isEqualTo(nextMonth.toString());
  }

  @Test
  void downgradeToFreeClearsThePaidPeriod() throws Exception {
    String accountId = registerAccount("Returned Retail", "returned-owner@example.com");
    patchPlan(accountId, "PRO", SubscriptionService.today().plusDays(10).toString());

    JsonNode free = patchPlan(accountId, "FREE", SubscriptionService.today().plusDays(10).toString());
    assertThat(free.get("plan").asText()).isEqualTo("FREE");
    assertThat(free.get("paidUntil").isNull()).isTrue();
  }

  @Test
  void expiringFilterAndCounterFindOnlySoonExpiringAccounts() throws Exception {
    String soonId = registerAccount("Soon Retail", "soon-owner@example.com");
    String laterId = registerAccount("Later Retail", "later-owner@example.com");
    patchPlan(soonId, "PRO", SubscriptionService.today().plusDays(3).toString());
    patchPlan(laterId, "PRO", SubscriptionService.today().plusDays(60).toString());

    JsonNode page = getJson("/api/platform/accounts?expiring=true&size=100", adminToken, 200);
    assertThat(idsOf(page)).contains(soonId).doesNotContain(laterId);

    assertThat(getJson("/api/platform/stats", adminToken, 200).get("expiringAccounts").asLong()).isPositive();

    JsonNode all = getJson("/api/platform/accounts?size=100", adminToken, 200);
    assertThat(idsOf(all)).contains(soonId, laterId);
  }

  private java.util.List<String> idsOf(JsonNode page) {
    java.util.List<String> ids = new java.util.ArrayList<>();
    page.get("items").forEach(item -> ids.add(item.get("id").asText()));
    return ids;
  }

  private String registerAccount(String accountName, String email) throws Exception {
    return postJson("/api/auth/register-account", null, """
        {
          "accountName":"%s",
          "storeName":"Main Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"%s",
          "password":"change-me-12345"
        }
        """.formatted(accountName, email), 201).get("accountId").asText();
  }

  private JsonNode patchPlan(String accountId, String plan, String paidUntil) throws Exception {
    String body = paidUntil == null
        ? "{\"plan\":\"%s\"}".formatted(plan)
        : "{\"plan\":\"%s\",\"paidUntil\":\"%s\"}".formatted(plan, paidUntil);
    String json = mockMvc.perform(patch("/api/platform/accounts/" + accountId + "/plan")
            .header("Authorization", "Bearer " + adminToken)
            .contentType(MediaType.APPLICATION_JSON)
            .content(body))
        .andExpect(status().is(200))
        .andReturn().getResponse().getContentAsString();
    return objectMapper.readTree(json);
  }

  private JsonNode getJson(String url, String token, int expectedStatus) throws Exception {
    String json = mockMvc.perform(get(url).header("Authorization", "Bearer " + token))
        .andExpect(status().is(expectedStatus))
        .andReturn().getResponse().getContentAsString();
    return objectMapper.readTree(json);
  }

  private JsonNode postJson(String url, String token, String body, int expectedStatus) throws Exception {
    var request = post(url).contentType(MediaType.APPLICATION_JSON).content(body);
    if (token != null) {
      request = request.header("Authorization", "Bearer " + token);
    }
    String json = mockMvc.perform(request)
        .andExpect(status().is(expectedStatus))
        .andReturn().getResponse().getContentAsString();
    return objectMapper.readTree(json);
  }
}
