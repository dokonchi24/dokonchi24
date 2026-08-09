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
class ProductBulkArchiveIntegrationTests {

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private ObjectMapper objectMapper;

  @Test
  void archivesOnlyConfirmedProductsAndPreservesOthers() throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Bulk Archive Retail",
          "storeName":"Main Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"bulk-archive-owner@example.com",
          "password":"change-me-12345"
        }
        """, 201);
    String token = auth.get("token").asText();
    String base = "/api/accounts/" + auth.get("accountId").asText()
        + "/stores/" + auth.get("storeId").asText();

    JsonNode first = createProduct(base, token, "478100000001", "First");
    JsonNode second = createProduct(base, token, "478100000002", "Second");
    createProduct(base, token, "478100000003", "Keep active");

    postJson(base + "/products/archive-bulk", token, """
        {
          "productIds":["%s","%s"],
          "confirmationCount":1
        }
        """.formatted(first.get("id").asText(), second.get("id").asText()), 400);

    JsonNode before = getJson(base + "/products/page?page=0&size=10", token, 200);
    assertThat(before.get("total").asLong()).isEqualTo(3);

    JsonNode result = postJson(base + "/products/archive-bulk", token, """
        {
          "productIds":["%s","%s"],
          "confirmationCount":2
        }
        """.formatted(first.get("id").asText(), second.get("id").asText()), 200);
    assertThat(result.get("archived").asInt()).isEqualTo(2);

    JsonNode after = getJson(base + "/products/page?page=0&size=10", token, 200);
    assertThat(after.get("total").asLong()).isEqualTo(1);
    assertThat(after.get("items").get(0).get("name").asText()).isEqualTo("Keep active");
  }

  private JsonNode createProduct(String base, String token, String barcode, String name) throws Exception {
    return postJson(base + "/products", token, """
        {
          "barcode":"%s",
          "name":"%s",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":1000,
          "salePrice":1500
        }
        """.formatted(barcode, name), 201);
  }

  private JsonNode getJson(String path, String token, int expectedStatus) throws Exception {
    String response = mockMvc.perform(get(path).header("Authorization", "Bearer " + token))
        .andExpect(status().is(expectedStatus))
        .andReturn().getResponse().getContentAsString();
    return objectMapper.readTree(response);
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
