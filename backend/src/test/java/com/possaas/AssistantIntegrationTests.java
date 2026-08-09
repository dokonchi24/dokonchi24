package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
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
class AssistantIntegrationTests {

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private ObjectMapper objectMapper;

  @Test
  void reportsConfigurationAndFallsBackSafelyWithoutApiKey() throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Assistant Test Retail",
          "storeName":"Main Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"assistant-owner@example.com",
          "password":"change-me-12345"
        }
        """, 201);
    String token = auth.get("token").asText();
    String base = "/api/accounts/" + auth.get("accountId").asText()
        + "/stores/" + auth.get("storeId").asText() + "/assistant";

    JsonNode statusResponse = getJson(base + "/status", token, 200);
    assertThat(statusResponse.get("configured").asBoolean()).isFalse();
    assertThat(statusResponse.get("dailyLimit").asInt()).isEqualTo(20);
    assertThat(statusResponse.get("usedToday").asLong()).isZero();

    JsonNode chat = postJson(base + "/chat", token, """
        {
          "message":"Что сегодня с продажами?",
          "language":"ru",
          "history":[]
        }
        """, 200);
    assertThat(chat.get("available").asBoolean()).isFalse();
    assertThat(chat.get("errorCode").asText()).isEqualTo("NOT_CONFIGURED");
    assertThat(chat.get("usage").get("usedToday").asLong()).isZero();

    postJson(base + "/chat", token, """
        {"message":"", "language":"ru"}
        """, 400);
  }

  private JsonNode getJson(String path, String token, int expectedStatus) throws Exception {
    String response = mockMvc.perform(get(path).header("Authorization", "Bearer " + token))
        .andExpect(status().is(expectedStatus))
        .andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private JsonNode postJson(String path, String token, String body, int expectedStatus) throws Exception {
    var request = post(path).contentType(MediaType.APPLICATION_JSON).content(body);
    if (token != null) request.header("Authorization", "Bearer " + token);
    String response = mockMvc.perform(request)
        .andExpect(status().is(expectedStatus))
        .andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }
}
