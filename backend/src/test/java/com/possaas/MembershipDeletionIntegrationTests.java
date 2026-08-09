package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
class MembershipDeletionIntegrationTests {

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private ObjectMapper objectMapper;

  @Test
  void ownerCanDeleteAManagerButNotThemselvesOrTheOwner() throws Exception {
    JsonNode ownerAuth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Delete Member Retail",
          "storeName":"Main Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"delete-member-owner@example.com",
          "password":"change-me-12345"
        }
        """, 201);
    String token = ownerAuth.get("token").asText();
    String accountId = ownerAuth.get("accountId").asText();

    JsonNode manager = postJson("/api/accounts/" + accountId + "/members", token, """
        {"name":"Manager 1","email":"manager1-delete@example.com","password":"change-me-12345","role":"MANAGER","storeId":null}
        """, 201);
    String managerMembershipId = manager.get("membershipId").asText();

    JsonNode members = getJson("/api/accounts/" + accountId + "/members", token, 200);
    assertThat(members).hasSize(2);

    String ownerMembershipId = null;
    for (JsonNode m : members) {
      if (m.get("role").asText().equals("OWNER")) {
        ownerMembershipId = m.get("membershipId").asText();
      }
    }
    assertThat(ownerMembershipId).isNotNull();

    // Cannot delete the account owner.
    deleteExpect("/api/accounts/" + accountId + "/members/" + ownerMembershipId, token, 409);

    // Cannot delete your own membership.
    deleteExpect("/api/accounts/" + accountId + "/members/" + ownerMembershipId, token, 409);

    // Can delete a manager.
    deleteExpect("/api/accounts/" + accountId + "/members/" + managerMembershipId, token, 204);

    JsonNode membersAfter = getJson("/api/accounts/" + accountId + "/members", token, 200);
    assertThat(membersAfter).hasSize(1);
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

  private void deleteExpect(String path, String token, int status) throws Exception {
    mockMvc.perform(delete(path).header("Authorization", "Bearer " + token))
        .andExpect(status().is(status));
  }
}
