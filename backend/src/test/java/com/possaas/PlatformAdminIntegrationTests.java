package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.possaas.users.AppUser;
import com.possaas.users.AppUserRepository;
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
class PlatformAdminIntegrationTests {

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private ObjectMapper objectMapper;

  @Autowired
  private AppUserRepository userRepository;

  @Autowired
  private PasswordEncoder passwordEncoder;

  @Test
  void platformAdminCanManageAndOpenAnyAccount() throws Exception {
    AppUser admin = new AppUser();
    admin.setEmail("platform-admin@example.com");
    admin.setName("Platform Admin");
    admin.setPasswordHash(passwordEncoder.encode("change-me-12345"));
    admin.setPlatformAdmin(true);
    userRepository.save(admin);

    JsonNode adminAuth = postJson("/api/auth/login", null, """
        {
          "email":"platform-admin@example.com",
          "password":"change-me-12345"
        }
        """, 200);
    assertThat(adminAuth.get("platformAdmin").asBoolean()).isTrue();
    assertThat(adminAuth.get("accountId").isNull()).isTrue();
    String adminToken = adminAuth.get("token").asText();

    JsonNode ownerAuth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Plan Test Retail",
          "storeName":"Main Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"plan-owner@example.com",
          "password":"change-me-12345"
        }
        """, 201);
    String accountId = ownerAuth.get("accountId").asText();
    String storeId = ownerAuth.get("storeId").asText();
    String ownerToken = ownerAuth.get("token").asText();

    JsonNode accountPage = getJson("/api/platform/accounts?query=Plan&page=0&size=10", adminToken, 200);
    assertThat(accountPage.get("total").asLong()).isPositive();
    JsonNode accounts = accountPage.get("items");
    boolean found = false;
    for (JsonNode acc : accounts) {
      if (acc.get("id").asText().equals(accountId)) {
        found = true;
        assertThat(acc.get("plan").asText()).isEqualTo("FREE");
      }
    }
    assertThat(found).isTrue();

    JsonNode updated = patchJson("/api/platform/accounts/" + accountId + "/plan", adminToken, """
        {"plan":"PRO"}
        """, 200);
    assertThat(updated.get("plan").asText()).isEqualTo("PRO");

    JsonNode details = getJson("/api/platform/accounts/" + accountId, adminToken, 200);
    assertThat(details.get("account").get("id").asText()).isEqualTo(accountId);
    assertThat(details.get("stores")).hasSize(1);
    assertThat(details.get("stores").get(0).get("id").asText()).isEqualTo(storeId);
    assertThat(details.get("members")).hasSize(1);
    assertThat(details.get("members").get(0).get("role").asText()).isEqualTo("OWNER");
    assertThat(details.get("metrics").get("productCount").asLong()).isZero();

    JsonNode nickname = putJson("/api/platform/accounts/" + accountId + "/stores/" + storeId + "/nickname",
        adminToken, "{\"nickname\":\"My private label\"}", 200);
    assertThat(nickname.get("nickname").asText()).isEqualTo("My private label");
    JsonNode tenantStores = getJson("/api/accounts/" + accountId + "/stores", ownerToken, 200);
    assertThat(tenantStores.get(0).has("nickname")).isFalse();

    JsonNode billing = postJson("/api/platform/accounts/" + accountId + "/billing", adminToken, """
        {"amount":250000,"currency":"UZS","status":"PAID","note":"Manual payment"}
        """, 201);
    assertThat(billing.get("amount").asLong()).isEqualTo(250000);

    JsonNode audit = getJson("/api/platform/audit?accountId=" + accountId, adminToken, 200);
    assertThat(audit.get("items").size()).isGreaterThanOrEqualTo(3);
    assertThat(getJson("/api/platform/system", adminToken, 200).get("database").asText()).isEqualTo("UP");

    // The platform token can open the regular tenant APIs without impersonating an owner token.
    getJson("/api/accounts/" + accountId + "/stores/" + storeId + "/products", adminToken, 200);

    JsonNode suspended = patchJson("/api/platform/accounts/" + accountId + "/status", adminToken, """
        {"status":"SUSPENDED"}
        """, 200);
    assertThat(suspended.get("status").asText()).isEqualTo("SUSPENDED");

    // Suspension is immediate for existing tenant tokens, while platform support retains access.
    mockMvc.perform(get("/api/accounts/" + accountId + "/stores/" + storeId + "/products")
            .header("Authorization", "Bearer " + ownerToken))
        .andExpect(status().isForbidden());
    postJson("/api/auth/login", null, """
        {
          "email":"plan-owner@example.com",
          "password":"change-me-12345"
        }
        """, 403);
    getJson("/api/accounts/" + accountId + "/stores/" + storeId + "/products", adminToken, 200);

    JsonNode reactivated = patchJson("/api/platform/accounts/" + accountId + "/status", adminToken, """
        {"status":"ACTIVE"}
        """, 200);
    assertThat(reactivated.get("status").asText()).isEqualTo("ACTIVE");
    getJson("/api/accounts/" + accountId + "/stores/" + storeId + "/products", ownerToken, 200);
  }

  @Test
  void regularOwnerCannotAccessPlatformEndpoints() throws Exception {
    JsonNode ownerAuth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Not Platform Admin Retail",
          "storeName":"Main Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"not-admin-owner@example.com",
          "password":"change-me-12345"
        }
        """, 201);
    String token = ownerAuth.get("token").asText();

    mockMvc.perform(get("/api/platform/accounts").header("Authorization", "Bearer " + token))
        .andExpect(status().isForbidden());
  }

  @Test
  void freePlanRejectsSecondStore() throws Exception {
    JsonNode ownerAuth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Free Plan Retail Stores",
          "storeName":"Main Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"free-plan-stores-owner@example.com",
          "password":"change-me-12345"
        }
        """, 201);
    String token = ownerAuth.get("token").asText();
    String accountId = ownerAuth.get("accountId").asText();

    // Registration already created the account's one allowed FREE-plan store.
    postJson("/api/accounts/" + accountId + "/stores", token, """
        {"name":"Second Store"}
        """, 402);
  }

  @Test
  void freePlanRejectsFourthMember() throws Exception {
    JsonNode ownerAuth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Free Plan Retail Members",
          "storeName":"Main Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"free-plan-members-owner@example.com",
          "password":"change-me-12345"
        }
        """, 201);
    String token = ownerAuth.get("token").asText();
    String accountId = ownerAuth.get("accountId").asText();

    // Owner membership already counts as 1 of 3 allowed on FREE. Add two more (accountants need no store).
    postJson("/api/accounts/" + accountId + "/members", token, """
        {"name":"Accountant 1","email":"accountant1@example.com","password":"change-me-12345","role":"ACCOUNTANT","storeId":null}
        """, 201);
    postJson("/api/accounts/" + accountId + "/members", token, """
        {"name":"Accountant 2","email":"accountant2@example.com","password":"change-me-12345","role":"ACCOUNTANT","storeId":null}
        """, 201);

    // 4th membership on the account exceeds the FREE plan's limit of 3.
    postJson("/api/accounts/" + accountId + "/members", token, """
        {"name":"Accountant 3","email":"accountant3@example.com","password":"change-me-12345","role":"ACCOUNTANT","storeId":null}
        """, 402);
  }

  private JsonNode getJson(String path, String token, int status) throws Exception {
    String response = mockMvc.perform(get(path).header("Authorization", "Bearer " + token))
        .andExpect(status().is(status))
        .andReturn()
        .getResponse()
        .getContentAsString();
    return objectMapper.readTree(response);
  }

  private JsonNode postJson(String path, String token, String body, int status) throws Exception {
    var request = post(path)
        .contentType(MediaType.APPLICATION_JSON)
        .content(body);
    if (token != null) {
      request.header("Authorization", "Bearer " + token);
    }
    String response = mockMvc.perform(request)
        .andExpect(status().is(status))
        .andReturn()
        .getResponse()
        .getContentAsString();
    return objectMapper.readTree(response);
  }

  private JsonNode patchJson(String path, String token, String body, int status) throws Exception {
    String response = mockMvc.perform(patch(path)
            .header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON)
            .content(body))
        .andExpect(status().is(status))
        .andReturn()
        .getResponse()
        .getContentAsString();
    return objectMapper.readTree(response);
  }

  private JsonNode putJson(String path, String token, String body, int status) throws Exception {
    String response = mockMvc.perform(put(path)
            .header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON)
            .content(body))
        .andExpect(status().is(status))
        .andReturn()
        .getResponse()
        .getContentAsString();
    return objectMapper.readTree(response);
  }
}
