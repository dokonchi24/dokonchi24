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

@ActiveProfiles("test")
@AutoConfigureMockMvc
@SpringBootTest
class PosFlowIntegrationTests {

  @Autowired
  private MockMvc mockMvc;

  @Autowired
  private ObjectMapper objectMapper;

  @Test
  void completesMainPosFlow() throws Exception {
    JsonNode auth = postJson("/api/auth/register-account", null, """
        {
          "accountName":"Demo Retail",
          "storeName":"Main Store",
          "timezone":"Asia/Tashkent",
          "ownerName":"Owner",
          "email":"owner-flow@example.com",
          "password":"change-me-12345"
        }
        """, 201);
    String token = auth.get("token").asText();
    String accountId = auth.get("accountId").asText();
    String storeId = auth.get("storeId").asText();

    JsonNode product = postJson("/api/accounts/" + accountId + "/stores/" + storeId + "/products", token, """
        {
          "barcode":"478000000001",
          "name":"Test Product",
          "productType":"PIECE",
          "unit":"PCS",
          "purchasePrice":5000,
          "salePrice":7000
        }
        """, 201);
    String productId = product.get("id").asText();

    putJson("/api/accounts/" + accountId + "/stores/" + storeId + "/inventory/" + productId, token, """
        {
          "quantity":25,
          "reason":"Initial stock"
        }
        """, 200);

    JsonNode sale = postJson("/api/accounts/" + accountId + "/stores/" + storeId + "/sales", token, """
        {
          "paymentMethod":"CASH",
          "discountTotal":0,
          "items":[
            {
              "productId":"%s",
              "quantity":2
            }
          ]
        }
        """.formatted(productId), 201);

    assertThat(sale.get("total").decimalValue()).isEqualByComparingTo("14000.00");
    assertThat(sale.get("costTotal").decimalValue()).isEqualByComparingTo("10000.00");
    assertThat(sale.get("profit").decimalValue()).isEqualByComparingTo("4000.00");
    assertThat(sale.get("items")).hasSize(1);

    JsonNode inventory = getJson("/api/accounts/" + accountId + "/stores/" + storeId + "/inventory", token, 200);
    assertThat(inventory).hasSize(1);
    assertThat(inventory.get(0).get("quantity").decimalValue()).isEqualByComparingTo("23.000");

    postJson("/api/accounts/" + accountId + "/stores/" + storeId + "/expenses", token, """
        {
          "description":"Rent",
          "amount":1000,
          "category":"Аренда",
          "paymentMethod":"TRANSFER",
          "comment":"Monthly rent"
        }
        """, 201);

    JsonNode analytics = getJson("/api/accounts/" + accountId + "/stores/" + storeId + "/analytics", token, 200);
    JsonNode today = analytics.get("today");

    assertThat(today.get("checks").asLong()).isEqualTo(1);
    assertThat(today.get("revenue").decimalValue()).isEqualByComparingTo("14000.00");
    assertThat(today.get("cost").decimalValue()).isEqualByComparingTo("10000.00");
    assertThat(today.get("grossProfit").decimalValue()).isEqualByComparingTo("4000.00");
    assertThat(today.get("expenses").decimalValue()).isEqualByComparingTo("1000.00");
    assertThat(today.get("netProfit").decimalValue()).isEqualByComparingTo("3000.00");
    assertThat(analytics.get("topProducts")).hasSize(1);

    JsonNode growth = getJson(
        "/api/accounts/" + accountId + "/stores/" + storeId + "/growth-opportunities?analysisDays=30",
        token,
        200);
    assertThat(growth.get("currentRevenue").decimalValue()).isEqualByComparingTo("14000.00");
    assertThat(growth.get("opportunityCount").asInt()).isEqualTo(1);
    assertThat(growth.get("opportunities").get(0).get("reason").asText()).isEqualTo("GROWING_DEMAND");
  }

  @Test
  void rejectsUnauthenticatedAccountRequest() throws Exception {
    mockMvc.perform(get("/api/accounts/00000000-0000-0000-0000-000000000000/products"))
        .andExpect(status().isForbidden());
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
