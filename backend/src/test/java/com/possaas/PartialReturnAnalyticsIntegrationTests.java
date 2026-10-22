package com.possaas;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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

/**
 * Частичный возврат должен убирать из отчётов только возвращённую часть чека,
 * а не весь чек целиком.
 */
@ActiveProfiles("test")
@AutoConfigureMockMvc
@SpringBootTest
class PartialReturnAnalyticsIntegrationTests {

  @Autowired private MockMvc mockMvc;
  @Autowired private ObjectMapper objectMapper;

  @Test
  void partialReturnRemovesOnlyTheReturnedPartFromRevenueAndDemand() throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Return Analytics",
          "storeName":"Parts Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"owner-return-analytics@example.com",
          "password":"change-me-12345"
        }
        """, 201);
    String token = auth.get("token").asText();
    String base = "/api/accounts/" + auth.get("accountId").asText()
        + "/stores/" + auth.get("storeId").asText();

    JsonNode product = postJson(base + "/products", token, """
        {
          "barcode":"4780000007777",
          "name":"Kolodka",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":12000,
          "salePrice":20000
        }
        """, 201);
    String productId = product.get("id").asText();
    putJson(base + "/inventory/" + productId, token, """
        {"quantity":5,"reason":"Initial stock"}
        """, 200);

    // продажа на 100 000 (5 × 20 000), себестоимость 60 000, прибыль 40 000
    JsonNode sale = postJson(base + "/sales", token, """
        {"paymentMethod":"CASH","discountTotal":0,"items":[{"productId":"%s","quantity":5}]}
        """.formatted(productId), 201);
    String saleId = sale.get("id").asText();
    String saleItemId = sale.get("items").get(0).get("id").asText();

    JsonNode beforeReturn = getJson(base + "/analytics/today", token, 200);
    assertThat(beforeReturn.get("revenue").decimalValue()).isEqualByComparingTo("100000.00");
    assertThat(beforeReturn.get("grossProfit").decimalValue()).isEqualByComparingTo("40000.00");
    assertThat(beforeReturn.get("checks").asLong()).isEqualTo(1);
    assertThat(soldQuantity(base, token, productId)).isEqualByComparingTo("5");

    // частичный возврат на 20 000 (1 шт.)
    postJson(base + "/sales/" + saleId + "/return", token, """
        {"items":[{"saleItemId":"%s","quantity":1}],"reason":"NOT_FITTING"}
        """.formatted(saleItemId), 200);

    JsonNode afterPartial = getJson(base + "/analytics/today", token, 200);
    assertThat(afterPartial.get("revenue").decimalValue()).isEqualByComparingTo("80000.00");
    assertThat(afterPartial.get("cost").decimalValue()).isEqualByComparingTo("48000.00");
    assertThat(afterPartial.get("grossProfit").decimalValue()).isEqualByComparingTo("32000.00");
    assertThat(afterPartial.get("netProfit").decimalValue()).isEqualByComparingTo("32000.00");
    // возврат — не отдельный чек
    assertThat(afterPartial.get("checks").asLong()).isEqualTo(1);
    // спрос уменьшился ровно на возвращённое количество
    assertThat(soldQuantity(base, token, productId)).isEqualByComparingTo("4");

    JsonNode analytics = getJson(base + "/analytics", token, 200);
    JsonNode top = analytics.get("topProducts").get(0);
    assertThat(top.get("productId").asText()).isEqualTo(productId);
    assertThat(top.get("quantity").decimalValue()).isEqualByComparingTo("4");
    assertThat(top.get("revenue").decimalValue()).isEqualByComparingTo("80000.00");
    assertThat(top.get("profit").decimalValue()).isEqualByComparingTo("32000.00");
    JsonNode todayTrend = analytics.get("trend").get(analytics.get("trend").size() - 1);
    assertThat(todayTrend.get("revenue").decimalValue()).isEqualByComparingTo("80000.00");
    assertThat(todayTrend.get("checks").asLong()).isEqualTo(1);
    assertThat(analytics.get("paymentBreakdown").get("cashRevenue").decimalValue())
        .isEqualByComparingTo("80000.00");
    assertThat(analytics.get("paymentBreakdown").get("cashCount").asLong()).isEqualTo(1);

    // возврат остатка гасит чек полностью
    postJson(base + "/sales/" + saleId + "/return", token, """
        {"items":[{"saleItemId":"%s","quantity":4}],"reason":"DEFECT"}
        """.formatted(saleItemId), 200);

    JsonNode afterFull = getJson(base + "/analytics/today", token, 200);
    assertThat(afterFull.get("revenue").decimalValue()).isEqualByComparingTo("0.00");
    assertThat(afterFull.get("cost").decimalValue()).isEqualByComparingTo("0.00");
    assertThat(afterFull.get("grossProfit").decimalValue()).isEqualByComparingTo("0.00");
    assertThat(afterFull.get("checks").asLong()).isZero();
    assertThat(soldQuantity(base, token, productId)).isNull();
    assertThat(getJson(base + "/analytics", token, 200).get("topProducts")).isEmpty();
  }

  /** Спрос по товару из планировщика закупок; null — товар не числится проданным. */
  private java.math.BigDecimal soldQuantity(String base, String token, String productId) throws Exception {
    for (JsonNode item : getJson(base + "/purchase-suggestions", token, 200)) {
      if (item.get("productId").asText().equals(productId)) {
        return item.get("sold7").decimalValue();
      }
    }
    return null;
  }

  private JsonNode getJson(String path, String token, int expectedStatus) throws Exception {
    String response = mockMvc.perform(get(path).header("Authorization", "Bearer " + token))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
    return objectMapper.readTree(response);
  }

  private JsonNode postJson(String path, String token, String body, int expectedStatus) throws Exception {
    var request = post(path).contentType(MediaType.APPLICATION_JSON).content(body);
    if (token != null) request.header("Authorization", "Bearer " + token);
    String response = mockMvc.perform(request).andExpect(status().is(expectedStatus))
        .andReturn().getResponse().getContentAsString();
    return response.isBlank() ? objectMapper.createObjectNode() : objectMapper.readTree(response);
  }

  private JsonNode putJson(String path, String token, String body, int expectedStatus) throws Exception {
    String response = mockMvc.perform(put(path).header("Authorization", "Bearer " + token)
            .contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
    return objectMapper.readTree(response);
  }
}
