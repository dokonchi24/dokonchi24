package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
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
class PurchasePlanningIntegrationTests {

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private ObjectMapper objectMapper;

  @Test
  void forecastsDemandAndKeepsAutomaticPlanInsideBudget() throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Purchase Planner Retail",
          "storeName":"Main Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"purchase-planner-owner@example.com",
          "password":"change-me-12345"
        }
        """, 201);
    String token = auth.get("token").asText();
    String base = "/api/accounts/" + auth.get("accountId").asText()
        + "/stores/" + auth.get("storeId").asText();

    JsonNode fast = createProduct(base, token, "Fast seller", 100, 300);
    JsonNode slow = createProduct(base, token, "Slow seller", 100, 300);
    String fastId = fast.get("id").asText();
    String slowId = slow.get("id").asText();

    setStock(base, token, fastId, 20);
    setStock(base, token, slowId, 2);
    sell(base, token, fastId, 20);
    sell(base, token, slowId, 2);

    JsonNode page = getJson(
        base + "/purchase-suggestions/page?page=0&size=10"
            + "&analysisDays=30&coverageDays=7&budget=500",
        token,
        200);

    assertThat(page.get("total").asLong()).isEqualTo(2);
    assertThat(page.get("plannedCost").decimalValue())
        .isLessThanOrEqualTo(new BigDecimal("500"));
    assertThat(page.get("remainingBudget").decimalValue())
        .isGreaterThanOrEqualTo(BigDecimal.ZERO);
    assertThat(page.get("totalNeedCost").decimalValue())
        .isGreaterThan(page.get("plannedCost").decimalValue());

    JsonNode fastPlan = findProduct(page.get("items"), fastId);
    JsonNode slowPlan = findProduct(page.get("items"), slowId);
    assertThat(fastPlan.get("sold7").decimalValue()).isEqualByComparingTo("20");
    assertThat(slowPlan.get("sold7").decimalValue()).isEqualByComparingTo("2");
    assertThat(fastPlan.get("plannedQty").decimalValue())
        .isGreaterThan(slowPlan.get("plannedQty").decimalValue());
    assertThat(fastPlan.get("suggestedQty").decimalValue())
        .isGreaterThan(fastPlan.get("plannedQty").decimalValue());

    JsonNode fullPlan = getJson(
        base + "/purchase-suggestions/plan?analysisDays=30&coverageDays=7",
        token,
        200);
    assertThat(fullPlan).hasSize(2);
    assertThat(findProduct(fullPlan, fastId).get("plannedQty").decimalValue())
        .isEqualByComparingTo(findProduct(fullPlan, fastId).get("suggestedQty").decimalValue());

    JsonNode aiAdvice = postJson(base + "/purchase-suggestions/ai-advice", token, """
        {
          "analysisDays":30,
          "coverageDays":7,
          "budget":500,
          "language":"ru",
          "question":"Что купить первым?"
        }
        """, 200);
    assertThat(aiAdvice.get("available").asBoolean()).isFalse();
    assertThat(aiAdvice.get("errorCode").asText()).isEqualTo("NOT_CONFIGURED");
  }

  private JsonNode createProduct(
      String base,
      String token,
      String name,
      int purchasePrice,
      int salePrice) throws Exception {
    return postJson(base + "/products", token, """
        {
          "barcode":"%s",
          "name":"%s",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":%d,
          "salePrice":%d
        }
        """.formatted(name.replace(" ", "-"), name, purchasePrice, salePrice), 201);
  }

  private void setStock(String base, String token, String productId, int quantity) throws Exception {
    putJson(base + "/inventory/" + productId, token,
        "{\"quantity\":" + quantity + ",\"reason\":\"Test stock\"}", 200);
  }

  private void sell(String base, String token, String productId, int quantity) throws Exception {
    postJson(base + "/sales", token, """
        {
          "paymentMethod":"CASH",
          "discountTotal":0,
          "items":[{"productId":"%s","quantity":%d}]
        }
        """.formatted(productId, quantity), 201);
  }

  private JsonNode findProduct(JsonNode items, String productId) {
    for (JsonNode item : items) {
      if (productId.equals(item.get("productId").asText())) return item;
    }
    throw new AssertionError("Product not found in purchase plan: " + productId);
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
}
