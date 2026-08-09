package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
class QuickAccessCatalogIntegrationTests {

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private ObjectMapper objectMapper;

  @Test
  void supportsBarcodeFreeQuickProductsAndLimitedPosSearch() throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Quick Product Retail",
          "storeName":"Main Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"quick-access-owner@example.com",
          "password":"change-me-12345"
        }
        """, 201);
    String token = auth.get("token").asText();
    String base = "/api/accounts/" + auth.get("accountId").asText()
        + "/stores/" + auth.get("storeId").asText();

    JsonNode bread = postJson(base + "/products", token, """
        {
          "barcode":"",
          "name":"Non",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":2000,
          "salePrice":3000,
          "quickAccess":false
        }
        """, 201);
    assertThat(bread.get("barcode").isNull()).isTrue();
    assertThat(bread.get("quickAccess").asBoolean()).isTrue();

    JsonNode drink = postJson(base + "/products", token, """
        {
          "barcode":"478000000099",
          "name":"Mineral water",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":2500,
          "salePrice":4000
        }
        """, 201);

    JsonNode quick = getJson(base + "/inventory/quick-access", token, 200);
    assertThat(quick).hasSize(1);
    assertThat(quick.get(0).get("name").asText()).isEqualTo("Non");

    JsonNode stillQuick = patchJson(
        base + "/products/" + bread.get("id").asText() + "/quick-access",
        token,
        "{\"quickAccess\":false}",
        200);
    assertThat(stillQuick.get("quickAccess").asBoolean()).isTrue();

    JsonNode noBarcodePage = getJson(base + "/products/page?mode=NO_BARCODE&page=0&size=10", token, 200);
    assertThat(noBarcodePage.get("total").asLong()).isEqualTo(1);
    assertThat(noBarcodePage.get("items").get(0).get("quantity").decimalValue())
        .isEqualByComparingTo("0");

    JsonNode search = getJson(base + "/inventory/search?query=478000000099&limit=24", token, 200);
    assertThat(search).hasSize(1);
    assertThat(search.get(0).get("productId").asText()).isEqualTo(drink.get("id").asText());

    patchJson(base + "/products/" + drink.get("id").asText() + "/quick-access", token, """
        {"quickAccess":true}
        """, 200);
    quick = getJson(base + "/inventory/quick-access", token, 200);
    assertThat(quick).hasSize(2);

    putJson(base + "/inventory/" + bread.get("id").asText(), token, """
        {"quantity":5,"reason":"Initial stock"}
        """, 200);
    JsonNode sale = postJson(base + "/sales", token, """
        {
          "paymentMethod":"CASH",
          "discountTotal":0,
          "items":[{"productId":"%s","quantity":1}]
        }
        """.formatted(bread.get("id").asText()), 201);
    assertThat(sale.get("items").get(0).get("barcode").isNull()).isTrue();

    JsonNode salesPage = getJson(base + "/sales/page?page=0&size=10", token, 200);
    assertThat(salesPage.get("items")).hasSize(1);
    assertThat(salesPage.get("total").asLong()).isEqualTo(1);
    assertThat(salesPage.get("revenue").decimalValue()).isEqualByComparingTo("3000");

    JsonNode purchasePage = getJson(base + "/purchase-suggestions/page?page=0&size=10", token, 200);
    assertThat(purchasePage.get("items")).isEmpty();
    assertThat(purchasePage.get("total").asLong()).isZero();

    JsonNode expensePage = getJson(base + "/expenses/page?page=0&size=10", token, 200);
    assertThat(expensePage.get("items")).isEmpty();
    assertThat(expensePage.get("total").asLong()).isZero();

    JsonNode analytics = getJson(base + "/analytics", token, 200);
    assertThat(analytics.get("lowStockTotal").asLong()).isEqualTo(2);
    JsonNode today = getJson(base + "/analytics/today", token, 200);
    assertThat(today.get("checks").asLong()).isEqualTo(1);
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
    return objectMapper.readTree(response);
  }

  private JsonNode putJson(String path, String token, String body, int expectedStatus) throws Exception {
    String response = mockMvc.perform(put(path)
            .header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON)
            .content(body))
        .andExpect(status().is(expectedStatus))
        .andReturn().getResponse().getContentAsString();
    return objectMapper.readTree(response);
  }

  private JsonNode patchJson(String path, String token, String body, int expectedStatus) throws Exception {
    String response = mockMvc.perform(patch(path)
            .header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON)
            .content(body))
        .andExpect(status().is(expectedStatus))
        .andReturn().getResponse().getContentAsString();
    return objectMapper.readTree(response);
  }
}
