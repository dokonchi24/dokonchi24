package com.possaas;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.possaas.accounts.Account;
import com.possaas.accounts.AccountRepository;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@ActiveProfiles("test")
@AutoConfigureMockMvc
@SpringBootTest
class StoreScopeIntegrationTests {

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private ObjectMapper objectMapper;

  @Autowired
  private AccountRepository accountRepository;

  @Test
  void cashierPinnedToOneStoreCannotReachAnotherStoreInSameAccount() throws Exception {
    JsonNode ownerAuth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Store Scope Retail",
          "storeName":"Main Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"store-scope-owner@example.com",
          "password":"change-me-12345"
        }
        """, 201);
    String ownerToken = ownerAuth.get("token").asText();
    String accountId = ownerAuth.get("accountId").asText();
    String mainStoreId = ownerAuth.get("storeId").asText();

    // Bypass the FREE-plan store limit directly for this test — upgrading via the
    // platform endpoint is already covered by PlatformAdminIntegrationTests.
    Account account = accountRepository.findById(UUID.fromString(accountId)).orElseThrow();
    account.setPlan("PRO");
    accountRepository.save(account);

    JsonNode secondStore = postJson("/api/accounts/" + accountId + "/stores", ownerToken, """
        {"name":"Branch 2"}
        """, 201);
    String branchStoreId = secondStore.get("id").asText();

    postJson("/api/accounts/" + accountId + "/members", ownerToken, """
        {"name":"Cashier Main","email":"cashier-main-store@example.com","password":"change-me-12345","role":"CASHIER","storeId":"%s"}
        """.formatted(mainStoreId), 201);

    JsonNode cashierAuth = postJson("/api/auth/login", null, """
        {"email":"cashier-main-store@example.com","password":"change-me-12345"}
        """, 200);
    String cashierToken = cashierAuth.get("token").asText();

    // Cashier can read inventory for their own assigned store.
    getExpect("/api/accounts/" + accountId + "/stores/" + mainStoreId + "/inventory", cashierToken, 200);

    // Cashier must NOT be able to reach a different store in the same account,
    // even though both stores belong to an account they're a genuine member of.
    getExpect("/api/accounts/" + accountId + "/stores/" + branchStoreId + "/inventory", cashierToken, 403);

    // The account-wide owner can read both stores freely.
    getExpect("/api/accounts/" + accountId + "/stores/" + mainStoreId + "/inventory", ownerToken, 200);
    getExpect("/api/accounts/" + accountId + "/stores/" + branchStoreId + "/inventory", ownerToken, 200);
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

  private void getExpect(String path, String token, int status) throws Exception {
    mockMvc.perform(get(path).header("Authorization", "Bearer " + token))
        .andExpect(status().is(status));
  }
}
